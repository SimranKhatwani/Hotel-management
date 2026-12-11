import { Coupon } from '../models/index.js';
import { ApiError } from '../utils/apiError.js';
import { COUPON_DISCOUNT_TYPES, ENTITY_STATUS } from '../utils/constants.js';
import { isValidObjectId, parsePagination } from '../utils/rbacHelpers.js';
import { assertFeatureEnabled } from './subscriptionQuota.service.js';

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
  { tenantId, code, bookingAmount, categoryIds = [] },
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

  const coupon = await Coupon.create({
    tenantId,
    code: normalizedCode,
    discountType: payload.discountType.toUpperCase(),
    discountValue: payload.discountValue,
    minimumBookingAmount: payload.minimumBookingAmount ?? 0,
    maximumDiscount: payload.maximumDiscount ?? null,
    validFrom,
    validUntil,
    usageLimit: payload.usageLimit ?? null,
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
    'discountType',
    'discountValue',
    'minimumBookingAmount',
    'maximumDiscount',
    'validFrom',
    'validUntil',
    'usageLimit',
    'applicableCategories',
    'status',
  ];
  for (const f of fields) {
    if (payload[f] !== undefined) {
      if (f === 'discountType' || f === 'status') coupon[f] = payload[f].toUpperCase();
      else if (f === 'validFrom' || f === 'validUntil') coupon[f] = new Date(payload[f]);
      else coupon[f] = payload[f];
    }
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
