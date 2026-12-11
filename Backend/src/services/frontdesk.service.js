/**
 * Front Desk Operations Service.
 * Handles arrivals, departures, room check-in (`CONFIRMED` -> `CHECKED_IN`, sets rooms `OCCUPIED`),
 * and check-out (validates folio settlement or balance policy, transitions rooms to `CLEANING`,
 * opens an automatic housekeeping task, and notifies connected clients).
 */
import mongoose from 'mongoose';
import {
  Booking,
  BookingRoom,
  Coupon,
  Guest,
  HousekeepingTask,
  Property,
  Room,
} from '../models/index.js';
import { ApiError } from '../utils/apiError.js';
import {
  BOOKING_STATUS,
  ENTITY_STATUS,
  HOUSEKEEPING_STATUS,
  INVOICE_STATUS,
  ROOM_STATUS,
} from '../utils/constants.js';
import { normalizeStayDates, normalizeUtcDayStart } from '../utils/dateHelpers.js';
import {
  assertPropertyAccess,
  getAccessibleBranchFilter,
  isValidObjectId,
  parsePagination,
} from '../utils/rbacHelpers.js';
import { sessionOpts, withTransaction } from '../utils/transactionHelper.js';
import { recordAuditLog } from './audit.service.js';
import { getUnavailableRoomIds } from './availability.service.js';
import { buildRoomPricingAndTotals, calculateGstTax } from './booking.service.js';
import { computeCouponDiscountAmount } from './coupon.service.js';
import { ensureAndRecalculateFolio } from './folio.service.js';
import { generateOrFinalizeInvoice } from './invoice.service.js';
import { createNotification, notifyCustomerAndBroadcast } from './notification.service.js';
import { recordOrProcessPayment } from './payment.service.js';
import { syncRoomReservationState } from './room.service.js';

function getUtcDayBounds(dateInput) {
  const start = normalizeUtcDayStart(dateInput || new Date());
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

    const originalRoomIds = bookingRooms.map((br) => br.roomId.toString());
    const originalRoomsDocs = await Room.find({ _id: { $in: originalRoomIds } })
      .select('roomNumber')
      .session(session)
      .lean();
    const originalRoomNumbers = originalRoomsDocs.map((r) => r.roomNumber);

    let targetRoomIds = [...originalRoomIds];
    let targetMealPlanByRoomId = new Map(
      bookingRooms.map((br) => [br.roomId.toString(), br.mealPlan || 'ROOM_ONLY'])
    );
    const defaultMealPlan = bookingRooms[0]?.mealPlan || 'ROOM_ONLY';

    if (Array.isArray(payload.roomIds) && payload.roomIds.length > 0) {
      const requested = payload.roomIds.map(String);
      for (const id of requested) {
        if (!isValidObjectId(id)) {
          throw new ApiError(400, `Invalid roomId in reallocation: ${id}`);
        }
      }
      if (new Set(requested).size !== requested.length) {
        throw new ApiError(400, 'Duplicate roomIds cannot be allocated at check-in.');
      }
      targetRoomIds = requested;
    } else if (Array.isArray(payload.reallocateRooms) && payload.reallocateRooms.length > 0) {
      const originalSet = new Set(originalRoomIds);
      const replacements = new Map();
      for (const swap of payload.reallocateRooms) {
        const fromId = String(swap.fromRoomId || swap.oldRoomId || '');
        const toId = String(swap.toRoomId || swap.newRoomId || '');
        if (!isValidObjectId(fromId) || !isValidObjectId(toId)) {
          throw new ApiError(400, 'reallocateRooms entries must have valid fromRoomId and toRoomId.');
        }
        if (!originalSet.has(fromId)) {
          throw new ApiError(400, `Room ${fromId} is not currently allocated to this booking.`);
        }
        replacements.set(fromId, toId);
        if (targetMealPlanByRoomId.has(fromId)) {
          targetMealPlanByRoomId.set(toId, targetMealPlanByRoomId.get(fromId));
        }
      }
      targetRoomIds = originalRoomIds.map((id) => replacements.get(id) || id);
      if (new Set(targetRoomIds).size !== targetRoomIds.length) {
        throw new ApiError(400, 'Reallocated room selection contains duplicate rooms.');
      }
    }

    const sameRoomSet =
      targetRoomIds.length === originalRoomIds.length &&
      targetRoomIds.every((id) => originalRoomIds.includes(id));
    const isReallocated = !sameRoomSet;

    if (isReallocated) {
      const InvoiceModel = mongoose.models.Invoice;
      if (InvoiceModel) {
        const finalizedInvoice = await InvoiceModel.findOne({
          bookingId: booking._id,
          status: { $in: [INVOICE_STATUS.FINALIZED, INVOICE_STATUS.PAID] },
        })
          .session(session)
          .lean();
        if (finalizedInvoice) {
          throw new ApiError(400, 'Cannot reallocate rooms after an invoice has been finalized.');
        }
      }

      const lockIds = [...new Set([...originalRoomIds, ...targetRoomIds])];
      await Room.updateMany(
        { _id: { $in: lockIds } },
        { $inc: { bookingLockVersion: 1 } },
        sessionOpts(session)
      );
    }

    const rooms = await Room.find({
      _id: { $in: targetRoomIds },
      tenantId: booking.tenantId,
      propertyId: booking.propertyId,
      isDeleted: false,
    }).session(session);

    if (rooms.length !== targetRoomIds.length) {
      throw new ApiError(
        404,
        'One or more target rooms do not exist or do not belong to this hotel branch.'
      );
    }

    for (const room of rooms) {
      if (
        [
          ROOM_STATUS.OCCUPIED,
          ROOM_STATUS.MAINTENANCE,
          ROOM_STATUS.BLOCKED,
          ROOM_STATUS.CLEANING,
        ].includes(room.status)
      ) {
        throw new ApiError(
          409,
          `Room ${room.roomNumber} is currently '${room.status}' and not ready for check-in.`
        );
      }
    }

    const unresolvedTasks = await HousekeepingTask.find({
      roomId: { $in: targetRoomIds },
      status: {
        $in: [
          HOUSEKEEPING_STATUS.PENDING,
          HOUSEKEEPING_STATUS.ASSIGNED,
          HOUSEKEEPING_STATUS.IN_PROGRESS,
          HOUSEKEEPING_STATUS.INSPECTION_REQUIRED,
        ],
      },
    })
      .select('roomId status')
      .session(session)
      .lean();

    if (unresolvedTasks.length > 0) {
      const taskRoomMap = new Map(rooms.map((r) => [r._id.toString(), r.roomNumber]));
      const blockedNums = unresolvedTasks
        .map((t) => taskRoomMap.get(t.roomId.toString()) || t.roomId)
        .join(', ');
      throw new ApiError(
        409,
        `Room(s) ${blockedNums} have pending or uninspected housekeeping and are not ready for check-in.`
      );
    }

    if (isReallocated) {
      const { checkInDate, checkOutDate, numberOfNights } = normalizeStayDates(
        booking.checkIn,
        booking.checkOut
      );
      const postLockUnavailable = await getUnavailableRoomIds({
        propertyId: booking.propertyId,
        checkInDate,
        checkOutDate,
        excludeBookingId: booking._id,
        session,
      });
      const conflict = rooms.find((r) => postLockUnavailable.has(r._id.toString()));
      if (conflict) {
        throw new ApiError(
          409,
          `Room ${conflict.roomNumber} is already booked by another reservation for these dates.`
        );
      }

      const allocatedEntries = rooms.map((room) => ({
        room: room.toObject(),
        mealPlan: payload.mealPlan || targetMealPlanByRoomId.get(room._id.toString()) || defaultMealPlan,
      }));

      const { subtotal, bookingRoomPayloads, categoryIds } = await buildRoomPricingAndTotals({
        tenantId: booking.tenantId,
        propertyId: booking.propertyId,
        checkInDate,
        checkOutDate,
        numberOfNights,
        allocatedEntries,
        adults: booking.adults,
        children: booking.children,
        session,
      });

      let discountAmount = 0;
      if (booking.couponId) {
        const coupon = await Coupon.findOne({
          _id: booking.couponId,
          tenantId: booking.tenantId,
          status: ENTITY_STATUS.ACTIVE,
        }).session(session);
        const couponEval = computeCouponDiscountAmount({
          coupon,
          bookingAmount: subtotal,
          categoryIds,
          strict: false,
        });
        discountAmount = couponEval.discountAmount;
      }

      const taxableAmount = Math.max(0, Number((subtotal - discountAmount).toFixed(2)));
      const avgNightlyPerRoom =
        bookingRoomPayloads.reduce((s, r) => s + r.pricePerNight, 0) / bookingRoomPayloads.length;
      const propertyDoc = await Property.findById(booking.propertyId).select('gstRate').session(session).lean();
      const taxAmount = calculateGstTax(taxableAmount, avgNightlyPerRoom, propertyDoc?.gstRate ?? null);
      const totalAmount = Number((taxableAmount + taxAmount).toFixed(2));

      booking.numberOfRooms = bookingRoomPayloads.length;
      booking.subtotal = subtotal;
      booking.discountAmount = discountAmount;
      booking.taxAmount = taxAmount;
      booking.totalAmount = totalAmount;

      await BookingRoom.deleteMany({ bookingId: booking._id }, sessionOpts(session));
      await BookingRoom.insertMany(
        bookingRoomPayloads.map((br) => ({
          ...br,
          bookingId: booking._id,
        })),
        sessionOpts(session)
      );

      const targetSet = new Set(targetRoomIds);
      const removedRoomIds = originalRoomIds.filter((id) => !targetSet.has(id));
      if (removedRoomIds.length > 0) {
        await syncRoomReservationState(removedRoomIds, session);
      }
    }

    await Room.updateMany(
      { _id: { $in: targetRoomIds } },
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
        idempotencyKey: `booking:${booking._id}:checked_in`,
        recipientEmail: guest?.email || null,
        recipientPhone: guest?.phone || null,
        templateData: {
          bookingNumber: booking.bookingNumber,
          rooms: rooms.map((r) => r.roomNumber).join(', '),
        },
      },
      session
    );

    await notifyCustomerAndBroadcast({
      tenantId: booking.tenantId,
      propertyId: booking.propertyId,
      booking,
      guestId: booking.guestId,
      email: guest?.email || null,
      eventType: 'GUEST_CHECK_IN',
      title: `Checked In — Room ${rooms.map((r) => r.roomNumber).join(', ')}`,
      message: `Welcome! Your reservation ${booking.bookingNumber} is now checked in (Room ${rooms.map((r) => r.roomNumber).join(', ')}).`,
      entityType: 'Booking',
      entityId: booking._id,
      idempotencyKey: `customer:booking:${booking._id}:checked_in`,
      socketEvent: 'booking:updated',
      socketPayload: { booking: booking.toJSON() },
      session,
    });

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
          reallocated: isReallocated,
          originalRoomIds,
          originalRooms: originalRoomNumbers,
          allocatedRoomIds: rooms.map((r) => r._id.toString()),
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

    await notifyCustomerAndBroadcast({
      tenantId: booking.tenantId,
      propertyId: booking.propertyId,
      booking,
      guestId: booking.guestId,
      eventType: 'GUEST_CHECK_OUT',
      title: `Checked Out (${booking.bookingNumber})`,
      message: `Thank you for staying with us! Your booking ${booking.bookingNumber} has been checked out.`,
      entityType: 'Booking',
      entityId: booking._id,
      idempotencyKey: `customer:booking:${booking._id}:checked_out`,
      socketEvent: 'booking:updated',
      socketPayload: { booking: booking.toJSON() },
      session,
    });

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
