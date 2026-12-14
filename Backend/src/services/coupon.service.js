import { Booking, Coupon, Guest } from '../models/index.js';
import { ApiError } from '../utils/apiError.js';
import {
  BOOKING_STATUS,
  COUPON_CONDITION_TYPES,
  COUPON_DISCOUNT_TYPES,
  ENTITY_STATUS,
} from '../utils/constants.js';
import { isValidObjectId, parsePagination } from '../utils/rbacHelpers.js';
import { assertFeatureEnabled } from './subscriptionQuota.service.js';

function escapeRegex(text) {
  return String(text || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

async function resolveCustomerBookingIdentityMatch(
  { tenantId, customerUserId = null, guestId = null, guestEmail = null, guestPhone = null },
  session = null
) {
  const normalizedEmail = guestEmail ? String(guestEmail).trim().toLowerCase() : '';
  const phoneDigits = guestPhone ? String(guestPhone).replace(/\D/g, '') : '';
  const guestOr = [];
  if (customerUserId) guestOr.push({ userId: customerUserId });
  if (guestId) guestOr.push({ _id: guestId });
  if (normalizedEmail) {
    guestOr.push({ email: new RegExp(`^${escapeRegex(normalizedEmail)}$`, 'i') });
  }
  if (phoneDigits) {
    guestOr.push({ phone: phoneDigits });
    if (phoneDigits.length >= 10) {
      guestOr.push({ phone: new RegExp(`${phoneDigits.slice(-10)}$`) });
    }
  }

  let matchedGuestIds = guestId ? [guestId] : [];
  if (guestOr.length > 0) {
    const matchedGuests = await Guest.find({ tenantId, $or: guestOr })
      .select('_id')
      .session(session)
      .lean();
    matchedGuestIds = [
      ...new Set([
        ...matchedGuestIds.map(String),
        ...matchedGuests.map((g) => String(g._id)),
      ]),
    ];
  }

  const bookingOr = [];
  if (customerUserId) bookingOr.push({ customerUserId });
  if (matchedGuestIds.length > 0) bookingOr.push({ guestId: { $in: matchedGuestIds } });

  return {
    hasIdentity: Boolean(customerUserId || matchedGuestIds.length > 0 || normalizedEmail || phoneDigits),
    hasPriorGuestRecords: bookingOr.length > 0,
    bookingMatchFilter: bookingOr.length > 0 ? { $or: bookingOr } : null,
  };
}

export function computeCouponDiscountAmount({ coupon, bookingAmount, categoryIds = [], strict = true }) {
  if (!coupon) return { eligible: false, discountAmount: 0 };

  if (bookingAmount < coupon.minimumBookingAmount) {
    if (strict) {
      throw new ApiError(
        400,
        `Minimum booking amount of ${coupon.minimumBookingAmount} is required to use coupon '${coupon.code}'.`
      );
    }
    return { eligible: false, discountAmount: 0 };
  }

  if (coupon.applicableCategories?.length > 0 && categoryIds.length > 0) {
    const allowedSet = new Set(coupon.applicableCategories.map((id) => id.toString()));
    const hasMatch = categoryIds.some((cid) => allowedSet.has(cid.toString()));
    if (!hasMatch) {
      if (strict) {
        throw new ApiError(400, `Coupon '${coupon.code}' is not applicable to the selected room category.`);
      }
      return { eligible: false, discountAmount: 0 };
    }
  }

  let discountAmount = 0;
  if (coupon.discountType === COUPON_DISCOUNT_TYPES.PERCENTAGE) {
    discountAmount = (bookingAmount * coupon.discountValue) / 100;
    if (coupon.maximumDiscount !== null && discountAmount > coupon.maximumDiscount) {
      discountAmount = coupon.maximumDiscount;
    }
  } else {
    discountAmount = coupon.discountValue;
  }

  discountAmount = Number(Math.min(bookingAmount, Math.max(0, discountAmount)).toFixed(2));
  return { eligible: true, discountAmount };
}

export async function validateAndCalculateCoupon(
  {
    tenantId,
    code,
    bookingAmount,
    categoryIds = [],
    customerUserId = null,
    guestId = null,
    guestEmail = null,
    guestPhone = null,
  },
  session = null
) {
  await assertFeatureEnabled(tenantId, 'coupons');

  const normalizedCode = code.trim().toUpperCase();
  const coupon = await Coupon.findOne({
    tenantId,
    code: normalizedCode,
    status: ENTITY_STATUS.ACTIVE,
  }).session(session);

  if (!coupon) {
    throw new ApiError(404, `Coupon '${normalizedCode}' is invalid or inactive.`);
  }

  const now = new Date();
  if (now < coupon.validFrom || now > coupon.validUntil) {
    throw new ApiError(400, `Coupon '${normalizedCode}' has expired or is not yet active.`);
  }

  if (coupon.usageLimit !== null && coupon.usedCount >= coupon.usageLimit) {
    throw new ApiError(400, `Coupon '${normalizedCode}' has reached its maximum usage limit.`);
  }

  const conditionType = coupon.conditionType || COUPON_CONDITION_TYPES.NONE;
  const effectivePerUserLimit =
    conditionType === COUPON_CONDITION_TYPES.FIRST_BOOKING
      ? 1
      : coupon.perUserLimit !== null && coupon.perUserLimit !== undefined
      ? Number(coupon.perUserLimit)
      : null;

  if (conditionType === COUPON_CONDITION_TYPES.FIRST_BOOKING || effectivePerUserLimit) {
    const identity = await resolveCustomerBookingIdentityMatch(
      { tenantId, customerUserId, guestId, guestEmail, guestPhone },
      session
    );

    if (conditionType === COUPON_CONDITION_TYPES.FIRST_BOOKING && !identity.hasIdentity) {
      throw new ApiError(
        400,
        `Coupon '${normalizedCode}' is valid only for first-time guests. Sign in or enter your guest email & mobile first.`
      );
    }

    if (identity.hasPriorGuestRecords && identity.bookingMatchFilter) {
      const baseActiveBookingFilter = {
        tenantId,
        bookingStatus: { $nin: [BOOKING_STATUS.CANCELLED, BOOKING_STATUS.NO_SHOW] },
        ...identity.bookingMatchFilter,
      };

      if (conditionType === COUPON_CONDITION_TYPES.FIRST_BOOKING) {
        const priorStayCount = await Booking.countDocuments(baseActiveBookingFilter).session(session);
        if (priorStayCount > 0) {
          throw new ApiError(
            400,
            `Coupon '${normalizedCode}' is valid only on a guest's first booking.`
          );
        }
      }

      if (effectivePerUserLimit) {
        const userCouponRedemptions = await Booking.countDocuments({
          ...baseActiveBookingFilter,
          $or: [{ couponId: coupon._id }, { couponCode: coupon.code }],
        }).session(session);

        if (userCouponRedemptions >= effectivePerUserLimit) {
          throw new ApiError(
            400,
            effectivePerUserLimit === 1
              ? `Coupon '${normalizedCode}' can only be applied once per guest.`
              : `Coupon '${normalizedCode}' can only be applied ${effectivePerUserLimit} time(s) per guest.`
          );
        }
      }
    }
  }

  const { discountAmount } = computeCouponDiscountAmount({
    coupon,
    bookingAmount,
    categoryIds,
    strict: true,
  });

  return {
    coupon,
    discountAmount,
  };
}

export async function createCoupon({ tenantId, payload }) {
  const normalizedCode = payload.code.trim().toUpperCase();
  const existing = await Coupon.findOne({ tenantId, code: normalizedCode });
  if (existing) {
    throw new ApiError(409, `Coupon code '${normalizedCode}' already exists in this tenant.`);
  }

  const validFrom = new Date(payload.validFrom);
  const validUntil = new Date(payload.validUntil);
  if (validUntil <= validFrom) {
    throw new ApiError(400, 'validUntil must be after validFrom.');
  }

  if (
    payload.discountType.toUpperCase() === COUPON_DISCOUNT_TYPES.PERCENTAGE &&
    (payload.discountValue <= 0 || payload.discountValue > 100)
  ) {
    throw new ApiError(400, 'Percentage discountValue must be between 0 and 100.');
  }

  const conditionType = Object.values(COUPON_CONDITION_TYPES).includes(
    String(payload.conditionType || '').toUpperCase()
  )
    ? String(payload.conditionType).toUpperCase()
    : COUPON_CONDITION_TYPES.NONE;
  const perUserLimit =
    conditionType === COUPON_CONDITION_TYPES.FIRST_BOOKING
      ? Math.max(1, Number(payload.perUserLimit || 1))
      : payload.perUserLimit !== undefined && payload.perUserLimit !== null && payload.perUserLimit !== ''
      ? Math.max(1, Number(payload.perUserLimit))
      : null;

  const coupon = await Coupon.create({
    tenantId,
    code: normalizedCode,
    title: payload.title ? String(payload.title).trim() : `${normalizedCode} Offer`,
    discountType: payload.discountType.toUpperCase(),
    discountValue: payload.discountValue,
    minimumBookingAmount: payload.minimumBookingAmount ?? 0,
    maximumDiscount: payload.maximumDiscount ?? null,
    validFrom,
    validUntil,
    usageLimit: payload.usageLimit ?? null,
    conditionType,
    perUserLimit,
    applicableCategories: payload.applicableCategories || [],
    status: payload.status ? payload.status.toUpperCase() : ENTITY_STATUS.ACTIVE,
  });

  return { coupon: coupon.toJSON() };
}

export async function listCoupons({ tenantId, query }) {
  const { page, limit, skip } = parsePagination(query);
  const filter = { tenantId };
  if (query.status) filter.status = query.status.toUpperCase();

  const [coupons, total] = await Promise.all([
    Coupon.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    Coupon.countDocuments(filter),
  ]);

  return {
    coupons,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
}

export async function getCouponById({ couponId, tenantId }) {
  if (!isValidObjectId(couponId)) throw new ApiError(400, 'Invalid coupon ID format.');

  const coupon = await Coupon.findOne({ _id: couponId, tenantId }).lean();
  if (!coupon) throw new ApiError(404, 'Coupon not found.');

  return { coupon };
}

export async function updateCoupon({ couponId, tenantId, payload }) {
  if (!isValidObjectId(couponId)) throw new ApiError(400, 'Invalid coupon ID format.');

  const coupon = await Coupon.findOne({ _id: couponId, tenantId });
  if (!coupon) throw new ApiError(404, 'Coupon not found.');

  const fields = [
    'title',
    'discountType',
    'discountValue',
    'minimumBookingAmount',
    'maximumDiscount',
    'validFrom',
    'validUntil',
    'usageLimit',
    'conditionType',
    'perUserLimit',
    'applicableCategories',
    'status',
  ];
  for (const f of fields) {
    if (payload[f] !== undefined) {
      if (f === 'discountType' || f === 'status' || f === 'conditionType') {
        coupon[f] = String(payload[f]).toUpperCase();
      } else if (f === 'validFrom' || f === 'validUntil') {
        coupon[f] = new Date(payload[f]);
      } else if (f === 'perUserLimit') {
        coupon[f] =
          payload[f] !== null && payload[f] !== '' ? Math.max(1, Number(payload[f])) : null;
      } else {
        coupon[f] = payload[f];
      }
    }
  }
  if (coupon.conditionType === COUPON_CONDITION_TYPES.FIRST_BOOKING && !coupon.perUserLimit) {
    coupon.perUserLimit = 1;
  }

  if (coupon.validUntil <= coupon.validFrom) {
    throw new ApiError(400, 'validUntil must be after validFrom.');
  }
  if (coupon.discountType === COUPON_DISCOUNT_TYPES.PERCENTAGE && Number(coupon.discountValue) > 100) {
    throw new ApiError(400, 'Percentage discount cannot exceed 100%.');
  }

  await coupon.save();
  return { coupon: coupon.toJSON() };
}

export async function deleteCoupon({ couponId, tenantId }) {
  if (!isValidObjectId(couponId)) throw new ApiError(400, 'Invalid coupon ID format.');

  const coupon = await Coupon.findOne({ _id: couponId, tenantId });
  if (!coupon) throw new ApiError(404, 'Coupon not found.');

  coupon.status = ENTITY_STATUS.INACTIVE;
  await coupon.save();
}
