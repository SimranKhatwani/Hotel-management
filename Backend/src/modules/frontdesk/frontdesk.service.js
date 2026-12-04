import {
  Booking,
  BookingRoom,
  Guest,
  HousekeepingTask,
  Room,
} from '../../models/index.js';
import { ApiError } from '../../utils/apiError.js';
import {
  BOOKING_STATUS,
  HOUSEKEEPING_STATUS,
  ROOM_STATUS,
} from '../../utils/constants.js';
import {
  assertPropertyAccess,
  getAccessibleBranchFilter,
  isValidObjectId,
  parsePagination,
} from '../../utils/rbacHelpers.js';
import { sessionOpts, withTransaction } from '../../utils/transactionHelper.js';
import { recordAuditLog } from '../auditLogs/audit.service.js';
import { ensureAndRecalculateFolio } from '../folios/folio.service.js';
import { generateOrFinalizeInvoice } from '../invoices/invoice.service.js';
import { createNotification } from '../notifications/notification.service.js';
import { recordOrProcessPayment } from '../payments/payment.service.js';

function getUtcDayBounds(dateInput) {
  const raw = dateInput ? new Date(dateInput) : new Date();
  const start = new Date(Date.UTC(raw.getUTCFullYear(), raw.getUTCMonth(), raw.getUTCDate()));
  const end = new Date(start);
  end.setUTCDate(end.getUTCDate() + 1);
  return { start, end };
}

export async function listArrivals({ tenantId, callerUser, callerRole, membership, query }) {
  const { page, limit, skip } = parsePagination(query);
  const { start, end } = getUtcDayBounds(query.date);

  const filter = {
    tenantId,
    bookingStatus: { $in: [BOOKING_STATUS.CONFIRMED, BOOKING_STATUS.PENDING] },
    checkIn: { $gte: start, $lt: end },
  };

  const branchFilter = await getAccessibleBranchFilter({
    tenantId,
    callerUser,
    callerRole,
    membership,
    requestedPropertyId: query.propertyId || null,
  });
  if (branchFilter !== null) filter.propertyId = branchFilter;

  const [arrivals, total] = await Promise.all([
    Booking.find(filter)
      .populate({ path: 'guestId', select: 'name phone email idType idNumber isVIP' })
      .populate({ path: 'propertyId', select: 'name code' })
      .sort({ checkIn: 1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Booking.countDocuments(filter),
  ]);

  return {
    date: start.toISOString().slice(0, 10),
    arrivals,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
  };
}

export async function listDepartures({ tenantId, callerUser, callerRole, membership, query }) {
  const { page, limit, skip } = parsePagination(query);
  const { start, end } = getUtcDayBounds(query.date);

  const filter = {
    tenantId,
    bookingStatus: BOOKING_STATUS.CHECKED_IN,
    checkOut: { $gte: start, $lt: end },
  };

  const branchFilter = await getAccessibleBranchFilter({
    tenantId,
    callerUser,
    callerRole,
    membership,
    requestedPropertyId: query.propertyId || null,
  });
  if (branchFilter !== null) filter.propertyId = branchFilter;

  const [departures, total] = await Promise.all([
    Booking.find(filter)
      .populate({ path: 'guestId', select: 'name phone email isVIP' })
      .populate({ path: 'propertyId', select: 'name code' })
      .sort({ checkOut: 1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Booking.countDocuments(filter),
  ]);

  return {
    date: start.toISOString().slice(0, 10),
    departures,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
  };
}

export async function checkInGuest({
  bookingId,
  tenantId,
  payload = {},
  callerUser,
  callerRole,
  membership,
}) {
  if (!isValidObjectId(bookingId)) throw new ApiError(400, 'Invalid bookingId format.');

  return withTransaction(async (session) => {
    const booking = await Booking.findOne({ _id: bookingId, tenantId }).session(session);
    if (!booking) throw new ApiError(404, 'Booking not found.');

    await assertPropertyAccess({
      propertyId: booking.propertyId,
      tenantId,
      callerUser,
      callerRole,
      membership,
    });

    if (booking.bookingStatus === BOOKING_STATUS.CHECKED_IN) {
      throw new ApiError(409, 'Booking is already checked in.');
    }
    if (booking.bookingStatus !== BOOKING_STATUS.CONFIRMED) {
      throw new ApiError(400, `Only CONFIRMED bookings can be checked in (current: ${booking.bookingStatus}).`);
    }

    const guest = await Guest.findById(booking.guestId).session(session);
    if (!guest) throw new ApiError(404, 'Associated guest profile not found.');

    if (payload.idType) guest.idType = payload.idType.toUpperCase();
    if (payload.idNumber) guest.idNumber = payload.idNumber.trim();
    if (payload.idType || payload.idNumber) {
      await guest.save(sessionOpts(session));
    }

    const bookingRooms = await BookingRoom.find({ bookingId: booking._id }).session(session);
    if (bookingRooms.length === 0) {
      throw new ApiError(400, 'No rooms are allocated to this booking.');
    }

    const roomIds = bookingRooms.map((br) => br.roomId);
    const rooms = await Room.find({ _id: { $in: roomIds }, isDeleted: false }).session(session);

    if (rooms.length !== roomIds.length) {
      throw new ApiError(404, 'One or more allocated rooms are missing.');
    }

    for (const room of rooms) {
      if ([ROOM_STATUS.OCCUPIED, ROOM_STATUS.MAINTENANCE, ROOM_STATUS.BLOCKED, ROOM_STATUS.CLEANING].includes(room.status)) {
        throw new ApiError(
          409,
          `Room ${room.roomNumber} is currently '${room.status}' and not ready for check-in.`
        );
      }
    }

    await Room.updateMany(
      { _id: { $in: roomIds } },
      { $set: { status: ROOM_STATUS.OCCUPIED } },
      sessionOpts(session)
    );

    booking.bookingStatus = BOOKING_STATUS.CHECKED_IN;
    booking.actualCheckInAt = new Date();
    await booking.save(sessionOpts(session));

    const { folio } = await ensureAndRecalculateFolio(booking._id, session);

    await createNotification(
      {
        tenantId: booking.tenantId,
        propertyId: booking.propertyId,
        eventType: 'GUEST_CHECK_IN',
        title: `Guest Checked In (${booking.bookingNumber})`,
        message: `${guest.name} checked into ${rooms.map((r) => r.roomNumber).join(', ')}.`,
        entityType: 'Booking',
        entityId: booking._id,
      },
      session
    );

    await recordAuditLog(
      {
        tenantId: booking.tenantId,
        propertyId: booking.propertyId,
        userId: callerUser._id,
        action: 'FRONTDESK_CHECK_IN',
        entityType: 'Booking',
        entityId: booking._id,
        metadata: {
          bookingNumber: booking.bookingNumber,
          rooms: rooms.map((r) => r.roomNumber),
        },
      },
      session
    );

    return {
      booking: booking.toJSON(),
      rooms: rooms.map((r) => ({ ...r.toJSON(), status: ROOM_STATUS.OCCUPIED })),
      folio: folio.toJSON(),
    };
  });
}

export async function checkOutGuest({
  bookingId,
  tenantId,
  payload = {},
  callerUser,
  callerRole,
  membership,
}) {
  if (!isValidObjectId(bookingId)) throw new ApiError(400, 'Invalid bookingId format.');

  return withTransaction(async (session) => {
    const booking = await Booking.findOne({ _id: bookingId, tenantId }).session(session);
    if (!booking) throw new ApiError(404, 'Booking not found.');

    await assertPropertyAccess({
      propertyId: booking.propertyId,
      tenantId,
      callerUser,
      callerRole,
      membership,
    });

    if (booking.bookingStatus === BOOKING_STATUS.CHECKED_OUT) {
      throw new ApiError(409, 'Booking is already checked out.');
    }
    if (booking.bookingStatus !== BOOKING_STATUS.CHECKED_IN) {
      throw new ApiError(400, `Only CHECKED_IN bookings can be checked out (current: ${booking.bookingStatus}).`);
    }

    let { folio } = await ensureAndRecalculateFolio(booking._id, session);

    // Optional settlement payment at checkout
    if (payload.payment) {
      const payAmount = payload.payment.amount ?? folio.balance;
      if (payAmount > 0) {
        const payRes = await recordOrProcessPayment({
          tenantId,
          payload: {
            bookingId: booking._id.toString(),
            amount: payAmount,
            method: payload.payment.method || 'PAY_AT_HOTEL',
            paymentType: 'FINAL',
          },
          callerUser,
          callerRole,
          membership,
          externalSession: session,
        });
        if (payRes.payment.status !== 'SUCCESS') {
          throw new ApiError(402, 'Checkout settlement payment failed.');
        }
        ({ folio } = await ensureAndRecalculateFolio(booking._id, session));
      }
    }

    if (folio.balance > 0 && !payload.allowPendingBalance) {
      throw new ApiError(
        400,
        `Outstanding folio balance of ${folio.balance} must be settled before checkout.`
      );
    }

    const { invoice } = await generateOrFinalizeInvoice(
      {
        bookingId: booking._id.toString(),
        tenantId,
        callerUser,
        callerRole,
        membership,
        finalize: true,
      },
      session
    );

    const bookingRooms = await BookingRoom.find({ bookingId: booking._id }).session(session).lean();
    const roomIds = bookingRooms.map((br) => br.roomId);

    await Room.updateMany(
      { _id: { $in: roomIds } },
      { $set: { status: ROOM_STATUS.CLEANING } },
      sessionOpts(session)
    );

    const createdTasks = await HousekeepingTask.insertMany(
      roomIds.map((roomId) => ({
        tenantId: booking.tenantId,
        propertyId: booking.propertyId,
        roomId,
        taskType: 'CHECKOUT_CLEANING',
        description: `Post-checkout room cleaning for booking ${booking.bookingNumber}`,
        status: HOUSEKEEPING_STATUS.PENDING,
      })),
      sessionOpts(session)
    );

    booking.bookingStatus = BOOKING_STATUS.CHECKED_OUT;
    booking.actualCheckOutAt = new Date();
    await booking.save(sessionOpts(session));

    await createNotification(
      {
        tenantId: booking.tenantId,
        propertyId: booking.propertyId,
        eventType: 'GUEST_CHECK_OUT',
        title: `Guest Checked Out (${booking.bookingNumber})`,
        message: `Booking ${booking.bookingNumber} checked out. ${createdTasks.length} housekeeping task(s) created.`,
        entityType: 'Booking',
        entityId: booking._id,
      },
      session
    );

    await createNotification(
      {
        tenantId: booking.tenantId,
        propertyId: booking.propertyId,
        eventType: 'HOUSEKEEPING_TASK',
        title: `New Checkout Cleaning Tasks (${booking.bookingNumber})`,
        message: `${createdTasks.length} room(s) marked CLEANING and queued for housekeeping.`,
        entityType: 'HousekeepingTask',
        entityId: createdTasks[0]?._id || null,
      },
      session
    );

    await recordAuditLog(
      {
        tenantId: booking.tenantId,
        propertyId: booking.propertyId,
        userId: callerUser._id,
        action: 'FRONTDESK_CHECK_OUT',
        entityType: 'Booking',
        entityId: booking._id,
        metadata: {
          bookingNumber: booking.bookingNumber,
          invoiceNumber: invoice.invoiceNumber,
          housekeepingTaskIds: createdTasks.map((t) => t._id),
        },
      },
      session
    );

    return {
      booking: booking.toJSON(),
      folio: folio.toJSON(),
      invoice,
      housekeepingTasks: createdTasks,
    };
  });
}
