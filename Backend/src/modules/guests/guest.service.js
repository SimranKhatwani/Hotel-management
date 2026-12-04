import { Booking, Guest } from '../../models/index.js';
import { ApiError } from '../../utils/apiError.js';
import { ENTITY_STATUS, GUEST_ID_TYPES } from '../../utils/constants.js';
import { isValidObjectId, parsePagination } from '../../utils/rbacHelpers.js';
import { sessionOpts } from '../../utils/transactionHelper.js';

/**
 * Finds an existing guest profile within the tenant by userId, email, or phone
 * to prevent unnecessary duplicate guest records, or creates one.
 */
export async function findOrCreateGuest({ tenantId, propertyId = null, userId = null, payload }, session = null) {
  const normalizedPhone = payload.phone?.trim();
  const normalizedEmail = payload.email?.trim().toLowerCase() || null;

  let existing = null;
  if (userId) {
    existing = await Guest.findOne({ tenantId, userId }).session(session);
  }
  if (!existing && normalizedEmail) {
    existing = await Guest.findOne({ tenantId, email: normalizedEmail }).session(session);
  }
  if (!existing && normalizedPhone) {
    existing = await Guest.findOne({ tenantId, phone: normalizedPhone }).session(session);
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

export async function createGuest({ tenantId, propertyId = null, payload }) {
  const { guest, created } = await findOrCreateGuest({
    tenantId,
    propertyId: propertyId || payload.propertyId || null,
    payload,
  });

  if (!created) {
    throw new ApiError(409, 'A guest profile with this phone or email already exists in this tenant.');
  }

  return { guest: guest.toJSON() };
}

export async function listGuests({ tenantId, query }) {
  const { page, limit, skip } = parsePagination(query);
  const filter = { tenantId };

  if (query.status) filter.status = query.status.toUpperCase();
  if (query.isVIP !== undefined) filter.isVIP = query.isVIP === 'true';
  if (query.propertyId) {
    if (!isValidObjectId(query.propertyId)) throw new ApiError(400, 'Invalid propertyId filter.');
    filter.propertyId = query.propertyId;
  }

  if (query.search) {
    const regex = new RegExp(query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ name: regex }, { email: regex }, { phone: regex }];
  }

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

export async function getGuestById({ guestId, tenantId }) {
  if (!isValidObjectId(guestId)) throw new ApiError(400, 'Invalid guest ID format.');

  const guest = await Guest.findOne({ _id: guestId, tenantId }).lean();
  if (!guest) throw new ApiError(404, 'Guest not found.');

  return { guest };
}

export async function updateGuest({ guestId, tenantId, payload }) {
  if (!isValidObjectId(guestId)) throw new ApiError(400, 'Invalid guest ID format.');

  const guest = await Guest.findOne({ _id: guestId, tenantId });
  if (!guest) throw new ApiError(404, 'Guest not found.');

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

export async function updateGuestStatus({ guestId, tenantId, status }) {
  if (!isValidObjectId(guestId)) throw new ApiError(400, 'Invalid guest ID format.');

  const guest = await Guest.findOne({ _id: guestId, tenantId });
  if (!guest) throw new ApiError(404, 'Guest not found.');

  guest.status = status.toUpperCase();
  await guest.save();
  return { guest: guest.toJSON() };
}

export async function getGuestBookings({ guestId, tenantId, query }) {
  if (!isValidObjectId(guestId)) throw new ApiError(400, 'Invalid guest ID format.');

  const guest = await Guest.findOne({ _id: guestId, tenantId }).lean();
  if (!guest) throw new ApiError(404, 'Guest not found.');

  const { page, limit, skip } = parsePagination(query);
  const filter = { tenantId, guestId: guest._id };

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
