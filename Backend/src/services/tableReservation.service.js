import crypto from 'node:crypto';
import {
  DiningTable,
  Guest,
  MENU_SECTIONS,
  Property,
  TABLE_RESERVATION_STATUS,
  TableReservation,
  WebsiteContent,
} from '../models/index.js';
import { emitToProperty, emitToUser } from '../realtime/socket.js';
import { ApiError } from '../utils/apiError.js';
import { ACCOUNT_TYPES, ENTITY_STATUS } from '../utils/constants.js';
import {
  assertPropertyAccess,
  getAccessibleBranchFilter,
  isValidObjectId,
  parsePagination,
} from '../utils/rbacHelpers.js';
import { recordAuditLog } from './audit.service.js';
import {
  createNotification,
  notifyCustomerAndBroadcast,
  resolveCustomerUserId,
} from './notification.service.js';

function generateReservationNumber() {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const rand = crypto.randomInt(1000, 9999);
  return `TBL-${datePart}-${rand}`;
}

export async function createTableReservation({ propertyId, payload, callerUser = null }) {
  if (!isValidObjectId(propertyId)) {
    throw new ApiError(400, 'Invalid propertyId format.');
  }

  const property = await Property.findOne({
    _id: propertyId,
    status: ENTITY_STATUS.ACTIVE,
    isPublished: true,
  }).lean();
  if (!property) {
    throw new ApiError(404, 'Published hotel property not found.');
  }

  let venueTitle = String(payload.venueTitle || '').trim();
  let venueLocation = String(payload.venueLocation || '').trim();
  let diningContentId = null;

  if (payload.diningContentId) {
    if (!isValidObjectId(payload.diningContentId)) {
      throw new ApiError(400, 'Invalid diningContentId format.');
    }
    const content = await WebsiteContent.findOne({
      _id: payload.diningContentId,
      propertyId: property._id,
      type: 'DINING',
      status: ENTITY_STATUS.ACTIVE,
    }).lean();
    if (!content) {
      throw new ApiError(404, 'Dining venue not found for this property.');
    }
    diningContentId = content._id;
    if (!venueTitle) venueTitle = content.title;
    if (!venueLocation) venueLocation = content.location || '';
  }

  if (!venueTitle) {
    venueTitle = `${property.hotelName || property.name} Dining`;
  }

  const guestName = String(payload.guestName || callerUser?.name || '').trim();
  const guestEmail = String(payload.guestEmail || callerUser?.email || '')
    .trim()
    .toLowerCase();
  const guestPhone = String(payload.guestPhone || callerUser?.phone || '').trim();
  const reservationDate = String(payload.reservationDate || '').trim();
  const timeSlot = String(payload.timeSlot || '').trim();
  const partySize = Number(payload.partySize || 2);
  const rawSection = String(payload.section || 'DINING').trim().toUpperCase();
  const section = MENU_SECTIONS.includes(rawSection) ? rawSection : 'DINING';
  const todayIso = new Date().toISOString().slice(0, 10);

  if (!guestName) throw new ApiError(400, 'Guest name is required.');
  if (!/^\d{10}$/.test(guestPhone)) {
    throw new ApiError(400, 'Guest mobile number must contain exactly 10 digits.');
  }
  if (!reservationDate || !/^\d{4}-\d{2}-\d{2}$/.test(reservationDate)) {
    throw new ApiError(400, 'A valid reservationDate (YYYY-MM-DD) is required.');
  }
  if (reservationDate < todayIso) {
    throw new ApiError(400, 'Reservation date cannot be in the past.');
  }
  if (!timeSlot) throw new ApiError(400, 'Preferred dining time slot is required.');
  if (!Number.isInteger(partySize) || partySize < 1 || partySize > 30) {
    throw new ApiError(400, 'Party size must be between 1 and 30 guests.');
  }

  // Validate availability and auto-assign an open dining table in the requested section if configured
  const sectionTables = await DiningTable.find({
    propertyId: property._id,
    section,
    status: ENTITY_STATUS.ACTIVE,
    isAvailable: true,
  })
    .sort({ capacity: 1, tableNumber: 1 })
    .lean();

  let assignedTable = null;
  if (sectionTables.length > 0) {
    const fittingTables = sectionTables.filter((t) => Number(t.capacity || 0) >= partySize);
    if (!fittingTables.length) {
      throw new ApiError(
        400,
        `No single table in ${section.replaceAll('_', ' ')} accommodates ${partySize} guests.`
      );
    }

    const activeSlotReservations = await TableReservation.find({
      propertyId: property._id,
      section,
      reservationDate,
      timeSlot,
      status: {
        $in: [
          TABLE_RESERVATION_STATUS.PENDING,
          TABLE_RESERVATION_STATUS.APPROVED,
          TABLE_RESERVATION_STATUS.SEATED,
        ],
      },
    })
      .select('tableId')
      .lean();

    const busyTableIds = new Set(
      activeSlotReservations.map((r) => String(r.tableId || '')).filter(Boolean)
    );
    assignedTable = fittingTables.find((t) => !busyTableIds.has(String(t._id))) || null;
    if (!assignedTable && activeSlotReservations.length >= fittingTables.length) {
      throw new ApiError(
        409,
        `All tables in ${section.replaceAll('_', ' ')} are booked for ${reservationDate} (${timeSlot}). Select another time slot.`
      );
    }
  }

  const resolvedUserId =
    callerUser?.accountType === ACCOUNT_TYPES.CUSTOMER
      ? callerUser._id
      : await resolveCustomerUserId({ email: guestEmail });

  const matchedGuest = guestEmail
    ? await Guest.findOne({ tenantId: property.tenantId, email: guestEmail })
        .select('_id')
        .lean()
    : await Guest.findOne({ tenantId: property.tenantId, phone: guestPhone })
        .select('_id')
        .lean();

  let reservation = null;
  for (let attempt = 0; attempt < 5; attempt += 1) {
    try {
      reservation = await TableReservation.create({
        tenantId: property.tenantId,
        propertyId: property._id,
        reservationNumber: generateReservationNumber(),
        diningContentId,
        section,
        tableId: assignedTable?._id || null,
        tableNumber: assignedTable?.tableNumber || '',
        venueTitle,
        venueLocation,
        userId: resolvedUserId || null,
        guestId: matchedGuest?._id || null,
        guestName,
        guestEmail,
        guestPhone,
        reservationDate,
        timeSlot,
        partySize,
        seatingPreference: String(payload.seatingPreference || 'Courtyard Seating').trim(),
        specialRequests: String(payload.specialRequests || '').trim(),
        status: TABLE_RESERVATION_STATUS.PENDING,
      });
      break;
    } catch (err) {
      if (err?.code === 11000 && attempt < 4) continue;
      throw err;
    }
  }

  const serialized = reservation.toJSON();

  await createNotification({
    tenantId: property.tenantId,
    propertyId: property._id,
    eventType: 'TABLE_RESERVATION_REQUEST',
    title: `Table Request ${serialized.reservationNumber}`,
    message: `${guestName} requested a table for ${partySize} at ${venueTitle} on ${reservationDate} (${timeSlot}).`,
    entityType: 'TableReservation',
    entityId: serialized._id,
    idempotencyKey: `table:${serialized._id}:created`,
  });

  emitToProperty(
    { tenantId: property.tenantId, propertyId: property._id },
    'table-reservation:new',
    { reservation: serialized }
  );

  await notifyCustomerAndBroadcast({
    tenantId: property.tenantId,
    propertyId: property._id,
    userId: resolvedUserId,
    guestId: matchedGuest?._id || null,
    email: guestEmail,
    eventType: 'TABLE_RESERVATION_REQUESTED',
    title: `Table Request Received (${serialized.reservationNumber})`,
    message: `Your table request for ${partySize} guest(s) at ${venueTitle} on ${reservationDate} at ${timeSlot} is pending hotel confirmation.`,
    entityType: 'TableReservation',
    entityId: serialized._id,
    idempotencyKey: `customer:table:${serialized._id}:requested`,
    socketEvent: 'table-reservation:updated',
    socketPayload: { reservation: serialized },
  });

  return { reservation: serialized };
}

export async function listCustomerTableReservations({ customerUserId, query = {} }) {
  const { page, limit, skip } = parsePagination(query);
  const filter = { userId: customerUserId };

  const [reservations, total] = await Promise.all([
    TableReservation.find(filter)
      .populate({ path: 'propertyId', select: 'name hotelName city slug' })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    TableReservation.countDocuments(filter),
  ]);

  return {
    reservations,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
  };
}

export async function cancelCustomerTableReservation({ reservationId, customerUserId, reason = '' }) {
  if (!isValidObjectId(reservationId)) {
    throw new ApiError(400, 'Invalid reservationId format.');
  }

  const reservation = await TableReservation.findOne({
    _id: reservationId,
    userId: customerUserId,
  });
  if (!reservation) {
    throw new ApiError(404, 'Table reservation not found.');
  }
  if (reservation.status === TABLE_RESERVATION_STATUS.CANCELLED) {
    throw new ApiError(400, 'Table reservation is already cancelled.');
  }

  reservation.status = TABLE_RESERVATION_STATUS.CANCELLED;
  reservation.adminNote = reason?.trim() || 'Cancelled by guest';
  reservation.reviewedAt = new Date();
  await reservation.save();

  const serialized = reservation.toJSON();

  await createNotification({
    tenantId: reservation.tenantId,
    propertyId: reservation.propertyId,
    eventType: 'TABLE_RESERVATION_CANCELLED',
    title: `Table Request Cancelled (${reservation.reservationNumber})`,
    message: `${reservation.guestName} cancelled table reservation for ${reservation.venueTitle} on ${reservation.reservationDate} (${reservation.timeSlot}).`,
    entityType: 'TableReservation',
    entityId: reservation._id,
  });

  emitToProperty(
    { tenantId: reservation.tenantId, propertyId: reservation.propertyId },
    'table-reservation:updated',
    { reservation: serialized }
  );
  emitToUser(customerUserId, 'table-reservation:updated', { reservation: serialized });

  return { reservation: serialized };
}

export async function listAdminTableReservations({
  tenantId,
  callerUser,
  callerRole,
  membership,
  query = {},
}) {
  const { page, limit, skip } = parsePagination(query);
  const filter = { tenantId };

  const branchFilter = await getAccessibleBranchFilter({
    tenantId,
    callerUser,
    callerRole,
    membership,
    requestedPropertyId: query.propertyId || null,
  });
  if (branchFilter !== null) {
    filter.propertyId = branchFilter;
  }
  if (query.status) {
    filter.status = String(query.status).toUpperCase();
  }
  if (query.section) {
    filter.section = String(query.section).toUpperCase();
  }
  if (query.reservationDate || query.date) {
    filter.reservationDate = String(query.reservationDate || query.date).trim();
  }
  if (query.search) {
    const q = String(query.search).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = { $regex: q, $options: 'i' };
    filter.$or = [{ guestName: regex }, { reservationNumber: regex }, { guestPhone: regex }];
  }

  const [reservations, total] = await Promise.all([
    TableReservation.find(filter)
      .populate({ path: 'propertyId', select: 'name hotelName city' })
      .populate({ path: 'tableId', select: 'tableNumber tableName section capacity' })
      .sort({ reservationDate: -1, createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    TableReservation.countDocuments(filter),
  ]);

  return {
    reservations,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
  };
}

export async function updateTableReservationStatus({
  reservationId,
  tenantId,
  status,
  tableId = undefined,
  tableNumber = undefined,
  adminNote = '',
  callerUser,
  callerRole,
  membership,
}) {
  if (!isValidObjectId(reservationId)) {
    throw new ApiError(400, 'Invalid table reservation ID format.');
  }

  const reservation = await TableReservation.findOne({ _id: reservationId, tenantId });
  if (!reservation) {
    throw new ApiError(404, 'Table reservation not found.');
  }

  await assertPropertyAccess({
    propertyId: reservation.propertyId,
    tenantId,
    callerUser,
    callerRole,
    membership,
  });

  if (tableId !== undefined && tableId !== null && tableId !== '') {
    if (!isValidObjectId(tableId)) throw new ApiError(400, 'Invalid tableId.');
    const table = await DiningTable.findOne({
      _id: tableId,
      tenantId,
      propertyId: reservation.propertyId,
      status: ENTITY_STATUS.ACTIVE,
    }).lean();
    if (!table) throw new ApiError(404, 'Selected table not found in this branch.');
    reservation.tableId = table._id;
    reservation.tableNumber = table.tableNumber;
  } else if (tableNumber !== undefined) {
    reservation.tableNumber = String(tableNumber || '').trim();
  }

  const nextStatus = status ? String(status).toUpperCase() : reservation.status;
  if (!Object.values(TABLE_RESERVATION_STATUS).includes(nextStatus)) {
    throw new ApiError(400, 'Unsupported table reservation status.');
  }

  reservation.status = nextStatus;
  if (adminNote !== undefined) {
    reservation.adminNote = String(adminNote || '').trim();
  }
  reservation.reviewedBy = callerUser._id;
  reservation.reviewedAt = new Date();
  await reservation.save();

  const serialized = reservation.toJSON();
  const isApproved = nextStatus === TABLE_RESERVATION_STATUS.APPROVED;
  const noteSuffix = reservation.adminNote ? ` Note: ${reservation.adminNote}` : '';
  const tableSuffix = reservation.tableNumber ? ` (Table ${reservation.tableNumber})` : '';

  await recordAuditLog({
    tenantId,
    propertyId: reservation.propertyId,
    userId: callerUser._id,
    action: `TABLE_RESERVATION_${nextStatus}`,
    entityType: 'TableReservation',
    entityId: reservation._id,
    metadata: {
      reservationNumber: reservation.reservationNumber,
      section: reservation.section,
      tableNumber: reservation.tableNumber,
      venueTitle: reservation.venueTitle,
      status: nextStatus,
    },
  });

  if ([TABLE_RESERVATION_STATUS.APPROVED, TABLE_RESERVATION_STATUS.CANCELLED, TABLE_RESERVATION_STATUS.SEATED].includes(nextStatus)) {
    await notifyCustomerAndBroadcast({
      tenantId,
      propertyId: reservation.propertyId,
      userId: reservation.userId,
      guestId: reservation.guestId,
      email: reservation.guestEmail,
      eventType: `TABLE_RESERVATION_${nextStatus}`,
      title: isApproved
        ? `Table Confirmed — ${reservation.venueTitle}`
        : nextStatus === TABLE_RESERVATION_STATUS.SEATED
        ? `Seated at ${reservation.venueTitle}`
        : `Table Cancelled — ${reservation.venueTitle}`,
      message: isApproved
        ? `Your table reservation (${reservation.reservationNumber})${tableSuffix} for ${reservation.partySize} guest(s) on ${reservation.reservationDate} at ${reservation.timeSlot} has been confirmed.${noteSuffix}`
        : nextStatus === TABLE_RESERVATION_STATUS.SEATED
        ? `You have been seated${tableSuffix} for reservation ${reservation.reservationNumber}.`
        : `Your table reservation (${reservation.reservationNumber}) for ${reservation.venueTitle} on ${reservation.reservationDate} at ${reservation.timeSlot} has been cancelled.${noteSuffix}`,
      entityType: 'TableReservation',
      entityId: reservation._id,
      idempotencyKey: `customer:table:${reservation._id}:${nextStatus.toLowerCase()}:${reservation.updatedAt.getTime()}`,
      socketEvent: 'table-reservation:updated',
      socketPayload: { reservation: serialized },
    });
  } else {
    emitToProperty(
      { tenantId, propertyId: reservation.propertyId },
      'table-reservation:updated',
      { reservation: serialized }
    );
  }

  return { reservation: serialized };
}
