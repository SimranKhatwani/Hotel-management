import { Booking, Guest } from '../models/index.js';
import { ApiError } from '../utils/apiError.js';
import {
  ACCOUNT_TYPES,
  ENTITY_STATUS,
  GUEST_ID_TYPES,
  SYSTEM_ROLE_CODES,
} from '../utils/constants.js';
import {
  assertPropertyAccess,
  getAccessibleBranchFilter,
  isValidObjectId,
  parsePagination,
} from '../utils/rbacHelpers.js';
import { sessionOpts } from '../utils/transactionHelper.js';

function isTenantWideCaller(callerUser, callerRole) {
  return (
    callerUser?.accountType === ACCOUNT_TYPES.SUPER_ADMIN ||
    callerRole?.code === SYSTEM_ROLE_CODES.TENANT_OWNER
  );
}

async function assertGuestBranchAccess({
  guest,
  tenantId,
  callerUser,
  callerRole,
  membership,
}) {
  if (isTenantWideCaller(callerUser, callerRole)) {
    return null;
  }

  const branchFilter = await getAccessibleBranchFilter({
    tenantId,
    callerUser,
    callerRole,
    membership,
  });

  const allowedBranchIds = Array.isArray(branchFilter?.$in)
    ? branchFilter.$in.map((id) => id.toString())
    : branchFilter
      ? [branchFilter.toString()]
      : [];

  const matchesProperty =
    guest.propertyId && allowedBranchIds.includes(guest.propertyId.toString());

  if (!matchesProperty) {
    const hasBranchBooking = await Booking.exists({
      tenantId,
      guestId: guest._id,
      propertyId: branchFilter,
    });
    if (!hasBranchBooking) {
      throw new ApiError(403, 'Access denied: guest does not belong to your assigned branch(es).');
    }
  }

  return branchFilter;
}

/**
 * Finds an existing guest profile within the tenant safely without cross-linking
 * unrelated walk-in profiles or exposing another customer's personal information.
 */
export async function findOrCreateGuest({ tenantId, propertyId = null, userId = null, payload }, session = null) {
  const normalizedPhone = payload.phone?.trim() || null;
  const normalizedEmail = payload.email?.trim().toLowerCase() || null;

  let existing = null;

  if (userId) {
    // 1. Always prefer an exact (tenantId, userId) match for returning authenticated customers
    existing = await Guest.findOne({ tenantId, userId }).session(session);

    // 2. If not linked yet, only link an unowned walk-in record with matching email AND non-conflicting phone
    if (!existing && normalizedEmail) {
      const emailCandidate = await Guest.findOne({
        tenantId,
        email: normalizedEmail,
        userId: null,
      }).session(session);

      if (
        emailCandidate &&
        (!emailCandidate.phone || !normalizedPhone || emailCandidate.phone === normalizedPhone)
      ) {
        existing = emailCandidate;
      }
    }
    // Never link a customer userId solely by phone number
  } else {
    // Walk-in / staff-created booking matching
    if (normalizedEmail) {
      const emailCandidate = await Guest.findOne({
        tenantId,
        email: normalizedEmail,
      }).session(session);

      if (
        emailCandidate &&
        !emailCandidate.userId &&
        (!emailCandidate.phone || !normalizedPhone || emailCandidate.phone === normalizedPhone)
      ) {
        existing = emailCandidate;
      }
    } else if (normalizedPhone) {
      // Phone-only walk-in matches only unlinked, email-less walk-in profiles
      existing = await Guest.findOne({
        tenantId,
        phone: normalizedPhone,
        userId: null,
        email: null,
      }).session(session);
    }
  }

  if (existing) {
    let changed = false;
    if (userId && !existing.userId) {
      existing.userId = userId;
      changed = true;
    }
    if (payload.name && payload.name.trim() !== existing.name) {
      existing.name = payload.name.trim();
      changed = true;
    }
    if (normalizedEmail && !existing.email) {
      existing.email = normalizedEmail;
      changed = true;
    }
    if (normalizedPhone && !existing.phone) {
      existing.phone = normalizedPhone;
      changed = true;
    }
    if (payload.idType && payload.idType !== existing.idType) {
      existing.idType = payload.idType.toUpperCase();
      changed = true;
    }
    if (payload.idNumber && !existing.idNumber) {
      existing.idNumber = payload.idNumber.trim();
      changed = true;
    }
    if (changed) {
      await existing.save(sessionOpts(session));
    }
    return { guest: existing, created: false };
  }

  const [created] = await Guest.create(
    [
      {
        tenantId,
        propertyId: propertyId || null,
        userId: userId || null,
        name: payload.name.trim(),
        email: normalizedEmail,
        phone: normalizedPhone,
        idType: payload.idType ? payload.idType.toUpperCase() : GUEST_ID_TYPES.OTHER,
        idNumber: payload.idNumber?.trim() || null,
        preferences: payload.preferences || [],
        notes: payload.notes?.trim() || '',
        isVIP: Boolean(payload.isVIP),
        status: ENTITY_STATUS.ACTIVE,
      },
    ],
    sessionOpts(session)
  );

  return { guest: created, created: true };
}

export async function createGuest({
  tenantId,
  propertyId = null,
  payload,
  callerUser,
  callerRole,
  membership,
}) {
  const targetPropertyId = propertyId || payload.propertyId || null;

  if (!isTenantWideCaller(callerUser, callerRole)) {
    if (!targetPropertyId || !isValidObjectId(targetPropertyId)) {
      throw new ApiError(400, 'Branch identifier (propertyId or x-branch-id) is required.');
    }
    await assertPropertyAccess({
      propertyId: targetPropertyId,
      tenantId,
      callerUser,
      callerRole,
      membership,
    });
  } else if (targetPropertyId) {
    if (!isValidObjectId(targetPropertyId)) {
      throw new ApiError(400, 'Invalid propertyId format.');
    }
    await assertPropertyAccess({
      propertyId: targetPropertyId,
      tenantId,
      callerUser,
      callerRole,
      membership,
    });
  }

  if (payload.email) {
    const normalizedEmail = payload.email.trim().toLowerCase();
    const existingByEmail = await Guest.findOne({ tenantId, email: normalizedEmail }).lean();
    if (existingByEmail) {
      throw new ApiError(409, 'A guest profile with this email already exists in this tenant.');
    }
  }

  const { guest, created } = await findOrCreateGuest({
    tenantId,
    propertyId: targetPropertyId,
    payload,
  });

  if (!created) {
    throw new ApiError(409, 'A guest profile with this phone or email already exists in this tenant.');
  }

  return { guest: guest.toJSON() };
}

export async function listGuests({ tenantId, callerUser, callerRole, membership, query }) {
  const { page, limit, skip } = parsePagination(query);
  const andConditions = [{ tenantId }];

  const branchFilter = await getAccessibleBranchFilter({
    tenantId,
    callerUser,
    callerRole,
    membership,
    requestedPropertyId: query.propertyId || null,
  });

  if (branchFilter !== null) {
    const bookingGuestIds = await Booking.distinct('guestId', {
      tenantId,
      propertyId: branchFilter,
    });
    andConditions.push({
      $or: [{ propertyId: branchFilter }, { _id: { $in: bookingGuestIds } }],
    });
  }

  if (query.status) andConditions.push({ status: query.status.toUpperCase() });
  if (query.isVIP !== undefined) andConditions.push({ isVIP: query.isVIP === 'true' });

  if (query.search) {
    const regex = new RegExp(query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    andConditions.push({ $or: [{ name: regex }, { email: regex }, { phone: regex }] });
  }

  const filter = andConditions.length === 1 ? andConditions[0] : { $and: andConditions };

  const [guests, total] = await Promise.all([
    Guest.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    Guest.countDocuments(filter),
  ]);

  return {
    guests,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
}

export async function getGuestById({ guestId, tenantId, callerUser, callerRole, membership }) {
  if (!isValidObjectId(guestId)) throw new ApiError(400, 'Invalid guest ID format.');

  const guest = await Guest.findOne({ _id: guestId, tenantId }).lean();
  if (!guest) throw new ApiError(404, 'Guest not found.');

  await assertGuestBranchAccess({
    guest,
    tenantId,
    callerUser,
    callerRole,
    membership,
  });

  return { guest };
}

export async function updateGuest({
  guestId,
  tenantId,
  payload,
  callerUser,
  callerRole,
  membership,
}) {
  if (!isValidObjectId(guestId)) throw new ApiError(400, 'Invalid guest ID format.');

  const guest = await Guest.findOne({ _id: guestId, tenantId });
  if (!guest) throw new ApiError(404, 'Guest not found.');

  await assertGuestBranchAccess({
    guest,
    tenantId,
    callerUser,
    callerRole,
    membership,
  });

  const fields = ['name', 'email', 'phone', 'idType', 'idNumber', 'preferences', 'notes', 'isVIP'];
  for (const f of fields) {
    if (payload[f] !== undefined) {
      if (f === 'idType') guest[f] = payload[f].toUpperCase();
      else if (f === 'email') guest[f] = payload[f]?.trim().toLowerCase() || null;
      else if (typeof payload[f] === 'string') guest[f] = payload[f].trim();
      else guest[f] = payload[f];
    }
  }

  await guest.save();
  return { guest: guest.toJSON() };
}

export async function updateGuestStatus({
  guestId,
  tenantId,
  status,
  callerUser,
  callerRole,
  membership,
}) {
  if (!isValidObjectId(guestId)) throw new ApiError(400, 'Invalid guest ID format.');

  const guest = await Guest.findOne({ _id: guestId, tenantId });
  if (!guest) throw new ApiError(404, 'Guest not found.');

  await assertGuestBranchAccess({
    guest,
    tenantId,
    callerUser,
    callerRole,
    membership,
  });

  guest.status = status.toUpperCase();
  await guest.save();
  return { guest: guest.toJSON() };
}

export async function getGuestBookings({
  guestId,
  tenantId,
  callerUser,
  callerRole,
  membership,
  query,
}) {
  if (!isValidObjectId(guestId)) throw new ApiError(400, 'Invalid guest ID format.');

  const guest = await Guest.findOne({ _id: guestId, tenantId }).lean();
  if (!guest) throw new ApiError(404, 'Guest not found.');

  const branchFilter = await assertGuestBranchAccess({
    guest,
    tenantId,
    callerUser,
    callerRole,
    membership,
  });

  const { page, limit, skip } = parsePagination(query);
  const filter = { tenantId, guestId: guest._id };
  if (branchFilter !== null) {
    filter.propertyId = branchFilter;
  }

  const [bookings, total] = await Promise.all([
    Booking.find(filter)
      .populate({ path: 'propertyId', select: 'name code city' })
      .sort({ checkIn: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Booking.countDocuments(filter),
  ]);

  return {
    guest,
    bookings,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
}
