/**
 * Booking Lifecycle & Availability Service.
 * Manages transactional room allocations using optimistic `bookingLockVersion` checks,
 * authoritative RateRule + meal-plan + coupon + GST totals, status transitions,
 * room state sync (`AVAILABLE` / `RESERVED`), folio recalculation, and Socket.IO broadcasts.
 */
import crypto from 'node:crypto';
import mongoose from 'mongoose';
import {
  Booking,
  BookingRoom,
  Coupon,
  Folio,
  FolioCharge,
  Property,
  RateRule,
  Room,
  RoomCategory,
} from '../models/index.js';
import { ApiError } from '../utils/apiError.js';
import {
  ACCOUNT_TYPES,
  BOOKING_PAYMENT_STATUS,
  BOOKING_SOURCES,
  BOOKING_STATUS,
  ENTITY_STATUS,
  FOLIO_CHARGE_TYPES,
  INVOICE_STATUS,
  MEAL_PLAN_SURCHARGES,
  ROOM_STATUS,
} from '../utils/constants.js';
import {
  assertPropertyAccess,
  getAccessibleBranchFilter,
  isValidObjectId,
  parsePagination,
} from '../utils/rbacHelpers.js';
import { sessionOpts, withTransaction } from '../utils/transactionHelper.js';
import { recordAuditLog } from './audit.service.js';
import { ensureAndRecalculateFolio } from './folio.service.js';
import { computeCouponDiscountAmount, validateAndCalculateCoupon } from './coupon.service.js';
import { findOrCreateGuest } from './guest.service.js';
import { createNotification, notifyCustomerAndBroadcast } from './notification.service.js';
import { calculateRoomStayPricing } from './rate.service.js';
import { syncRoomReservationState } from './room.service.js';
import { getUnavailableRoomIds, normalizeStayDates } from './availability.service.js';

function generateBookingNumber() {
  const num = crypto.randomInt(1000, 10000);
  return `#${num}`;
}

async function generateUniqueBookingNumber(session = null) {
  for (let attempt = 0; attempt < 12; attempt += 1) {
    const candidate = generateBookingNumber();
    const exists = await Booking.exists({ bookingNumber: candidate }).session(session);
    if (!exists) return candidate;
  }
  return `#${crypto.randomInt(10000, 100000)}`;
}

export function calculateGstTax(taxableAmount, averageNightlyRatePerRoom, customGstRate = null) {
  if (customGstRate !== null && customGstRate !== undefined && Number.isFinite(Number(customGstRate))) {
    const rate = Math.max(0, Math.min(28, Number(customGstRate))) / 100;
    return Number((taxableAmount * rate).toFixed(2));
  }
  // Default Indian hospitality GST slab: 12% up to 7500/night, 18% above 7500/night
  const rate = averageNightlyRatePerRoom > 7500 ? 0.18 : 0.12;
  return Number((taxableAmount * rate).toFixed(2));
}

/**
 * Validates categories/occupancy and computes per-room pricing payloads and stay subtotal.
 */
export async function buildRoomPricingAndTotals({
  tenantId,
  propertyId,
  checkInDate,
  checkOutDate,
  numberOfNights,
  allocatedEntries,
  adults,
  children,
  session = null,
}) {
  const categoryIds = [...new Set(allocatedEntries.map((e) => e.room.categoryId.toString()))];
  const categories = await RoomCategory.find({
    _id: { $in: categoryIds },
    tenantId,
    propertyId,
    status: ENTITY_STATUS.ACTIVE,
  })
    .session(session)
    .lean();

  const activeRules = await RateRule.find({
    propertyId,
    categoryId: { $in: categoryIds },
    status: ENTITY_STATUS.ACTIVE,
    startDate: { $lte: checkOutDate },
    endDate: { $gte: checkInDate },
  })
    .session(session)
    .lean();

  const categoryMap = new Map(categories.map((c) => [c._id.toString(), c]));

  let totalMaxOccupancy = 0;
  for (const entry of allocatedEntries) {
    const cat = categoryMap.get(entry.room.categoryId.toString());
    if (!cat) {
      throw new ApiError(400, 'Room category for allocated room is inactive or missing.');
    }
    totalMaxOccupancy += cat.maxOccupancy;
  }

  const totalGuests = adults + children;
  if (totalGuests > totalMaxOccupancy) {
    throw new ApiError(
      400,
      `Total guests (${totalGuests}) exceed allocated room capacity (${totalMaxOccupancy}).`
    );
  }

  const rulesByCategory = new Map();
  for (const rule of activeRules) {
    const k = rule.categoryId.toString();
    if (!rulesByCategory.has(k)) rulesByCategory.set(k, []);
    rulesByCategory.get(k).push(rule);
  }

  let subtotal = 0;
  const bookingRoomPayloads = [];

  for (const entry of allocatedEntries) {
    const cat = categoryMap.get(entry.room.categoryId.toString());
    if (!cat) {
      throw new ApiError(404, 'Room category for allocated room not found.');
    }

    const pricing = calculateRoomStayPricing({
      room: entry.room,
      category: cat,
      checkIn: checkInDate,
      checkOut: checkOutDate,
      activeRules: rulesByCategory.get(cat._id.toString()) || [],
    });

    const mealPlanCode = String(entry.mealPlan || 'ROOM_ONLY').toUpperCase();
    const isBreakfastPlan = ['BREAKFAST_INCLUDED', 'BREAKFAST', 'CP'].includes(mealPlanCode);
    const mealPlanPerNight = isBreakfastPlan
      ? Number(cat.breakfastPrice ?? MEAL_PLAN_SURCHARGES.BREAKFAST_INCLUDED)
      : MEAL_PLAN_SURCHARGES[mealPlanCode] || 0;
    const mealPlanTotal = Number((mealPlanPerNight * numberOfNights).toFixed(2));
    const roomLineTotal = Number((pricing.totalAmount + mealPlanTotal).toFixed(2));

    subtotal = Number((subtotal + roomLineTotal).toFixed(2));
    bookingRoomPayloads.push({
      tenantId,
      propertyId,
      roomId: entry.room._id,
      categoryId: cat._id,
      pricePerNight: pricing.averageNightlyRate,
      mealPlan: mealPlanCode,
      numberOfNights,
      lineTotal: roomLineTotal,
      nightlyBreakdown: pricing.nightlyBreakdown,
    });
  }

  return {
    subtotal,
    bookingRoomPayloads,
    categoryIds,
    totalMaxOccupancy,
  };
}

async function resolveRoomsToAllocate({
  tenantId,
  propertyId,
  checkInDate,
  checkOutDate,
  payload,
  excludeBookingId = null,
  session,
}) {
  const unavailableIds = await getUnavailableRoomIds({
    propertyId,
    checkInDate,
    checkOutDate,
    excludeBookingId,
    session,
  });

  // Case 1: Explicit roomIds provided by admin/reception
  if (Array.isArray(payload.roomIds) && payload.roomIds.length > 0) {
    const uniqueRoomIds = [...new Set(payload.roomIds.map(String))];
    for (const id of uniqueRoomIds) {
      if (!isValidObjectId(id)) throw new ApiError(400, `Invalid roomId: ${id}`);
    }

    const rooms = await Room.find({
      _id: { $in: uniqueRoomIds },
      tenantId,
      propertyId,
      isDeleted: false,
    })
      .session(session)
      .lean();

    if (rooms.length !== uniqueRoomIds.length) {
      throw new ApiError(404, 'One or more selected rooms do not exist in this branch.');
    }

    const categoryIds = [...new Set(rooms.map((r) => r.categoryId.toString()))];
    const activeCategories = await RoomCategory.find({
      _id: { $in: categoryIds },
      tenantId,
      propertyId,
      status: ENTITY_STATUS.ACTIVE,
    })
      .session(session)
      .lean();
    const activeCatSet = new Set(activeCategories.map((c) => c._id.toString()));

    for (const room of rooms) {
      if (!activeCatSet.has(room.categoryId.toString())) {
        throw new ApiError(400, `Room ${room.roomNumber} belongs to an inactive or invalid room category.`);
      }
      if (room.status === ROOM_STATUS.MAINTENANCE || room.status === ROOM_STATUS.BLOCKED) {
        throw new ApiError(409, `Room ${room.roomNumber} is currently ${room.status} and cannot be booked.`);
      }
      if (unavailableIds.has(room._id.toString())) {
        throw new ApiError(409, `Room ${room.roomNumber} is already booked for the selected dates.`);
      }
    }

    return rooms.map((room) => ({
      room,
      mealPlan: payload.mealPlan || 'ROOM_ONLY',
    }));
  }

  // Case 2: Category-based allocation (rooms array or single categoryId + numberOfRooms)
  const requests = Array.isArray(payload.rooms) && payload.rooms.length > 0
    ? payload.rooms
    : payload.categoryId
      ? [{ categoryId: payload.categoryId, quantity: payload.numberOfRooms || 1, mealPlan: payload.mealPlan || 'ROOM_ONLY' }]
      : [];

  if (requests.length === 0) {
    throw new ApiError(400, 'Specify either roomIds, categoryId, or rooms array to create a booking.');
  }

  const allocated = [];
  const usedInThisTx = new Set();

  for (const item of requests) {
    if (!isValidObjectId(item.categoryId)) {
      throw new ApiError(400, `Invalid categoryId: ${item.categoryId}`);
    }
    const quantity = Number(item.quantity || 1);
    if (!Number.isInteger(quantity) || quantity < 1) {
      throw new ApiError(400, 'Room quantity must be at least 1.');
    }

    const activeCategory = await RoomCategory.findOne({
      _id: item.categoryId,
      tenantId,
      propertyId,
      status: ENTITY_STATUS.ACTIVE,
    })
      .session(session)
      .lean();

    if (!activeCategory) {
      throw new ApiError(404, `Active room category ${item.categoryId} not found in this branch.`);
    }

    const rawCandidateRooms = await Room.find({
      tenantId,
      propertyId,
      categoryId: activeCategory._id,
      isDeleted: false,
      status: { $nin: [ROOM_STATUS.MAINTENANCE, ROOM_STATUS.BLOCKED] },
    })
      .session(session)
      .lean();

    const candidateRooms = [...rawCandidateRooms].sort((a, b) =>
      String(a.roomNumber || '').localeCompare(String(b.roomNumber || ''), undefined, {
        numeric: true,
        sensitivity: 'base',
      })
    );

    const freeRooms = candidateRooms.filter(
      (r) => !unavailableIds.has(r._id.toString()) && !usedInThisTx.has(r._id.toString())
    );

    if (freeRooms.length === 0) {
      throw new ApiError(
        409,
        `Rooms Full: All rooms in ${activeCategory.name} are already booked for the selected dates.`
      );
    }

    if (freeRooms.length < quantity) {
      throw new ApiError(
        409,
        `Rooms Full: Only ${freeRooms.length} room(s) available in ${activeCategory.name} for the selected dates (requested ${quantity}).`
      );
    }

    for (let i = 0; i < quantity; i++) {
      const chosen = freeRooms[i];
      usedInThisTx.add(chosen._id.toString());
      allocated.push({
        room: chosen,
        mealPlan: item.mealPlan || 'ROOM_ONLY',
      });
    }
  }

  return allocated;
}

export async function createBooking({
  tenantId = null,
  propertyId,
  payload,
  callerUser = null,
  sourceOverride = null,
}) {
  if (!isValidObjectId(propertyId)) {
    throw new ApiError(400, 'Invalid propertyId format.');
  }

  const property = await Property.findOne({
    _id: propertyId,
    status: ENTITY_STATUS.ACTIVE,
    ...(tenantId ? { tenantId } : {}),
  }).lean();

  if (!property) {
    throw new ApiError(404, 'Active hotel branch not found.');
  }

  const isCustomerCaller = callerUser?.accountType === ACCOUNT_TYPES.CUSTOMER;
  const isPublicOrCustomerCaller = !callerUser || isCustomerCaller;
  if (isPublicOrCustomerCaller) {
    if (!property.isPublished) {
      throw new ApiError(403, 'This property is not published for customer bookings.');
    }
    const activeTenant = await mongoose.models.Tenant.findOne({
      _id: property.tenantId,
      status: ENTITY_STATUS.ACTIVE,
    }).lean();
    if (!activeTenant) {
      throw new ApiError(403, 'This property is currently unavailable for bookings.');
    }
  }

  const adults = payload.adults !== undefined ? Number(payload.adults) : 1;
  const children = payload.children !== undefined ? Number(payload.children) : 0;
  if (!Number.isInteger(adults) || adults < 1) {
    throw new ApiError(400, 'adults must be a positive integer of at least 1.');
  }
  if (!Number.isInteger(children) || children < 0) {
    throw new ApiError(400, 'children must be a non-negative integer.');
  }

  const initialStatus = payload.bookingStatus
    ? payload.bookingStatus.toUpperCase()
    : BOOKING_STATUS.CONFIRMED;
  if (![BOOKING_STATUS.PENDING, BOOKING_STATUS.CONFIRMED].includes(initialStatus)) {
    throw new ApiError(
      400,
      'Initial bookingStatus must be PENDING or CONFIRMED. Use Front Desk endpoints for check-in or check-out.'
    );
  }
  if (isPublicOrCustomerCaller && initialStatus !== BOOKING_STATUS.CONFIRMED && initialStatus !== BOOKING_STATUS.PENDING) {
    throw new ApiError(400, 'Invalid initial booking status.');
  }

  const effectiveTenantId = property.tenantId;
  const { checkInDate, checkOutDate, numberOfNights } = normalizeStayDates(
    payload.checkIn,
    payload.checkOut
  );

  const result = await withTransaction(async (session) => {
    const allocatedEntries = await resolveRoomsToAllocate({
      tenantId: effectiveTenantId,
      propertyId: property._id,
      checkInDate,
      checkOutDate,
      payload,
      session,
    });

    const allocatedRoomIds = allocatedEntries.map((e) => e.room._id);

    // Lock allocated room documents in this transaction to serialize concurrent booking writes
    await Room.updateMany(
      { _id: { $in: allocatedRoomIds } },
      { $inc: { bookingLockVersion: 1 } },
      sessionOpts(session)
    );

    // Re-check date overlaps after lock acquisition inside transaction
    const postLockUnavailable = await getUnavailableRoomIds({
      propertyId: property._id,
      checkInDate,
      checkOutDate,
      session,
    });
    const conflict = allocatedEntries.find((e) => postLockUnavailable.has(e.room._id.toString()));
    if (conflict) {
      throw new ApiError(409, `Room ${conflict.room.roomNumber} was just booked by another request.`);
    }

    const {
      subtotal,
      bookingRoomPayloads,
      categoryIds,
    } = await buildRoomPricingAndTotals({
      tenantId: effectiveTenantId,
      propertyId: property._id,
      checkInDate,
      checkOutDate,
      numberOfNights,
      allocatedEntries,
      adults,
      children,
      session,
    });

    // Apply coupon if provided
    let discountAmount = 0;
    let appliedCoupon = null;
    if (payload.couponCode) {
      const guestInputForCoupon = payload.guest || {
        email: payload.guestEmail || callerUser?.email,
        phone: payload.guestPhone || callerUser?.phone,
      };
      const couponResult = await validateAndCalculateCoupon(
        {
          tenantId: effectiveTenantId,
          code: payload.couponCode,
          bookingAmount: subtotal,
          categoryIds,
          customerUserId:
            callerUser?.accountType === ACCOUNT_TYPES.CUSTOMER ? callerUser._id : null,
          guestId: payload.guestId || null,
          guestEmail: guestInputForCoupon?.email || null,
          guestPhone: guestInputForCoupon?.phone || null,
        },
        session
      );
      appliedCoupon = couponResult.coupon;
      discountAmount = couponResult.discountAmount;

      const updateQuery = {
        _id: appliedCoupon._id,
        status: ENTITY_STATUS.ACTIVE,
      };
      if (appliedCoupon.usageLimit !== null) {
        updateQuery.usedCount = { $lt: appliedCoupon.usageLimit };
      }

      const incremented = await Coupon.findOneAndUpdate(
        updateQuery,
        { $inc: { usedCount: 1 } },
        { returnDocument: 'after', ...sessionOpts(session) }
      );
      if (!incremented) {
        throw new ApiError(409, 'Coupon usage limit was reached concurrently.');
      }
    }

    const taxableAmount = Math.max(0, Number((subtotal - discountAmount).toFixed(2)));
    const avgNightlyPerRoom =
      bookingRoomPayloads.reduce((s, r) => s + r.pricePerNight, 0) / bookingRoomPayloads.length;
    const taxAmount = calculateGstTax(taxableAmount, avgNightlyPerRoom, property.gstRate ?? null);
    const totalAmount = Number((taxableAmount + taxAmount).toFixed(2));

    // Resolve guest
    const isCustomer = callerUser?.accountType === ACCOUNT_TYPES.CUSTOMER;
    const guestInput = payload.guest || {
      name: payload.guestName || callerUser?.name,
      email: payload.guestEmail || callerUser?.email,
      phone: payload.guestPhone || callerUser?.phone || '0000000000',
      idType: payload.idType,
      idNumber: payload.idNumber,
    };

    if (!guestInput?.name || !guestInput?.phone) {
      throw new ApiError(400, 'Guest name and phone are required to complete booking.');
    }

    let guest;
    if (payload.guestId && !isCustomer) {
      if (!isValidObjectId(payload.guestId)) throw new ApiError(400, 'Invalid guestId format.');
      const existingGuest = await mongoose.models.Guest.findOne({
        _id: payload.guestId,
        tenantId: effectiveTenantId,
      }).session(session);
      if (!existingGuest) throw new ApiError(404, 'Guest profile not found in this tenant.');
      guest = existingGuest;
    } else {
      const guestRes = await findOrCreateGuest(
        {
          tenantId: effectiveTenantId,
          propertyId: property._id,
          userId: isCustomer ? callerUser._id : null,
          payload: guestInput,
        },
        session
      );
      guest = guestRes.guest;
    }

    const [booking] = await Booking.create(
      [
        {
          tenantId: effectiveTenantId,
          propertyId: property._id,
          guestId: guest._id,
          customerUserId: isCustomer ? callerUser._id : null,
          bookingNumber: await generateUniqueBookingNumber(session),
          checkIn: checkInDate,
          checkOut: checkOutDate,
          adults,
          children,
          numberOfRooms: bookingRoomPayloads.length,
          subtotal,
          discountAmount,
          taxAmount,
          totalAmount,
          couponId: appliedCoupon?._id || null,
          couponCode: appliedCoupon?.code || null,
          source: (sourceOverride || payload.source || BOOKING_SOURCES.ADMIN).toUpperCase(),
          paymentStatus: BOOKING_PAYMENT_STATUS.UNPAID,
          bookingStatus: initialStatus,
          specialRequests: payload.specialRequests?.trim() || '',
          createdBy: callerUser?._id || null,
        },
      ],
      sessionOpts(session)
    );

    const createdRooms = await BookingRoom.insertMany(
      bookingRoomPayloads.map((br) => ({
        ...br,
        bookingId: booking._id,
      })),
      sessionOpts(session)
    );

    if (booking.bookingStatus === BOOKING_STATUS.CONFIRMED) {
      await ensureAndRecalculateFolio(booking._id, session);
      await syncRoomReservationState(allocatedRoomIds, session);
    }

    await createNotification(
      {
        tenantId: effectiveTenantId,
        propertyId: property._id,
        eventType: 'NEW_BOOKING',
        template:
          booking.bookingStatus === BOOKING_STATUS.CONFIRMED ? 'BOOKING_CONFIRMED' : null,
        title: `New Booking ${booking.bookingNumber}`,
        message: `New reservation for ${booking.numberOfRooms} room(s) from ${checkInDate.toISOString().slice(0, 10)} to ${checkOutDate.toISOString().slice(0, 10)}.`,
        entityType: 'Booking',
        entityId: booking._id,
        idempotencyKey: `booking:${booking._id}:created`,
        recipientEmail: guest?.email || null,
        recipientPhone: guest?.phone || null,
        templateData: {
          bookingNumber: booking.bookingNumber,
          hotelName: property.hotelName || property.name,
          checkIn: checkInDate.toISOString().slice(0, 10),
          checkOut: checkOutDate.toISOString().slice(0, 10),
          totalAmount: booking.totalAmount,
        },
      },
      session
    );

    await notifyCustomerAndBroadcast({
      tenantId: effectiveTenantId,
      propertyId: property._id,
      booking,
      guestId: guest?._id || booking.guestId,
      email: guest?.email || null,
      eventType:
        booking.bookingStatus === BOOKING_STATUS.CONFIRMED ? 'BOOKING_CONFIRMED' : 'NEW_BOOKING',
      title: `Booking ${booking.bookingNumber} ${booking.bookingStatus === BOOKING_STATUS.CONFIRMED ? 'Confirmed' : 'Received'}`,
      message: `Your stay at ${property.hotelName || property.name} (${checkInDate.toISOString().slice(0, 10)} → ${checkOutDate.toISOString().slice(0, 10)}) is ${booking.bookingStatus.toLowerCase()}.`,
      entityType: 'Booking',
      entityId: booking._id,
      idempotencyKey: `customer:booking:${booking._id}:created`,
      socketEvent: 'booking:updated',
      socketPayload: { booking: booking.toJSON() },
      session,
    });

    await recordAuditLog(
      {
        tenantId: effectiveTenantId,
        propertyId: property._id,
        userId: callerUser?._id || null,
        action: 'BOOKING_CREATED',
        entityType: 'Booking',
        entityId: booking._id,
        metadata: {
          bookingNumber: booking.bookingNumber,
          source: booking.source,
          totalAmount: booking.totalAmount,
        },
      },
      session
    );

    return {
      booking: booking.toJSON(),
      bookingRooms: createdRooms,
      guest: guest.toJSON(),
    };
  });

  return result;
}

async function attachFolioSummariesToBookings(rawBookings = []) {
  if (!rawBookings.length) return [];
  const bookingIds = rawBookings.map((b) => b._id).filter(Boolean);
  const folios = await Folio.find({ bookingId: { $in: bookingIds } }).lean();
  const folioIds = folios.map((f) => f._id);
  const nonRoomCharges = folioIds.length
    ? await FolioCharge.find({
        folioId: { $in: folioIds },
        chargeType: { $ne: FOLIO_CHARGE_TYPES.ROOM },
        amount: { $gt: 0 },
      })
        .sort({ createdAt: 1 })
        .lean()
    : [];

  const folioByBookingId = new Map(folios.map((f) => [String(f.bookingId), f]));
  const chargesByFolioId = new Map();
  for (const ch of nonRoomCharges) {
    const key = String(ch.folioId);
    const list = chargesByFolioId.get(key) || [];
    list.push({
      id: ch._id,
      chargeType: ch.chargeType,
      description: ch.description,
      baseAmount: Number(ch.baseAmount || 0),
      taxAmount: Number(ch.taxAmount || 0),
      amount: Number(ch.amount || 0),
      referenceId: ch.referenceId || null,
      createdAt: ch.createdAt,
    });
    chargesByFolioId.set(key, list);
  }

  return rawBookings.map((b) => {
    const folio = folioByBookingId.get(String(b._id));
    const extraCharges = folio ? chargesByFolioId.get(String(folio._id)) || [] : [];
    const extrasBaseTotal = Number(
      extraCharges.reduce((s, c) => s + Number(c.baseAmount || 0), 0).toFixed(2)
    );
    const extrasTaxTotal = Number(
      extraCharges.reduce((s, c) => s + Number(c.taxAmount || 0), 0).toFixed(2)
    );
    const extrasTotal = Number(
      extraCharges.reduce((s, c) => s + Number(c.amount || 0), 0).toFixed(2)
    );
    const roomTotal = Number(b.totalAmount || 0);
    const totalCharges = folio
      ? Number(folio.totalCharges || 0)
      : Number((roomTotal + extrasTotal).toFixed(2));
    const totalPaid = folio ? Number(folio.totalPaid || 0) : 0;
    const balanceDue = folio
      ? Number(folio.balanceDue || 0)
      : Math.max(0, Number((totalCharges - totalPaid).toFixed(2)));

    return {
      ...b,
      extraCharges,
      folioSummary: {
        folioId: folio?._id || null,
        status: folio?.status || 'OPEN',
        roomTotal,
        extrasBaseTotal,
        extrasTaxTotal,
        extrasTotal,
        totalCharges,
        totalPaid,
        balanceDue,
      },
    };
  });
}

export async function listBookings({ tenantId, callerUser, callerRole, membership, query }) {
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

  if (query.bookingStatus) filter.bookingStatus = query.bookingStatus.toUpperCase();
  if (query.paymentStatus) filter.paymentStatus = query.paymentStatus.toUpperCase();
  if (query.source) filter.source = query.source.toUpperCase();
  if (query.bookingNumber) filter.bookingNumber = query.bookingNumber.trim().toUpperCase();

  if (query.fromDate || query.toDate) {
    filter.checkIn = {};
    if (query.fromDate) filter.checkIn.$gte = new Date(query.fromDate);
    if (query.toDate) filter.checkIn.$lte = new Date(query.toDate);
  }

  const [rawBookings, total] = await Promise.all([
    Booking.find(filter)
      .populate({ path: 'guestId', select: 'name email phone isVIP' })
      .populate({ path: 'propertyId', select: 'name code city' })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Booking.countDocuments(filter),
  ]);

  let roomsByBookingId = new Map();
  if (rawBookings.length > 0) {
    const bookingRooms = await BookingRoom.find({
      bookingId: { $in: rawBookings.map((b) => b._id) },
    })
      .populate({ path: 'roomId', select: 'roomNumber floor status' })
      .populate({ path: 'categoryId', select: 'name basePrice' })
      .lean();

    roomsByBookingId = new Map();
    for (const br of bookingRooms) {
      const key = br.bookingId.toString();
      if (!roomsByBookingId.has(key)) roomsByBookingId.set(key, []);
      roomsByBookingId.get(key).push(br);
    }
  }

  const bookingsWithRooms = rawBookings.map((b) => {
    const assignedRooms = roomsByBookingId.get(b._id.toString()) || [];
    return {
      ...b,
      assignedRooms,
      assignedRoomIds: assignedRooms.map((br) => br.roomId?._id || br.roomId).filter(Boolean),
      roomNumbers: assignedRooms.map((br) => br.roomId?.roomNumber).filter(Boolean),
    };
  });

  const bookings = await attachFolioSummariesToBookings(bookingsWithRooms);

  return {
    bookings,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
}

export async function getBookingById({
  bookingId,
  tenantId,
  callerUser,
  callerRole,
  membership,
}) {
  if (!isValidObjectId(bookingId)) throw new ApiError(400, 'Invalid booking ID format.');

  const booking = await Booking.findOne({ _id: bookingId, tenantId })
    .populate({ path: 'guestId', select: 'name email phone idType idNumber isVIP' })
    .populate({ path: 'propertyId', select: 'name code hotelName city address checkInTime checkOutTime' })
    .lean();

  if (!booking) throw new ApiError(404, 'Booking not found.');

  await assertPropertyAccess({
    propertyId: booking.propertyId._id || booking.propertyId,
    tenantId,
    callerUser,
    callerRole,
    membership,
  });

  const rooms = await BookingRoom.find({ bookingId: booking._id })
    .populate({ path: 'roomId', select: 'roomNumber floor status' })
    .populate({ path: 'categoryId', select: 'name basePrice' })
    .lean();

  const [enrichedBooking] = await attachFolioSummariesToBookings([booking]);
  return { booking: enrichedBooking, rooms };
}

export async function updateBooking({
  bookingId,
  tenantId,
  payload,
  callerUser,
  callerRole,
  membership,
}) {
  if (!isValidObjectId(bookingId)) throw new ApiError(400, 'Invalid booking ID format.');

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

    if (![BOOKING_STATUS.PENDING, BOOKING_STATUS.CONFIRMED].includes(booking.bookingStatus)) {
      throw new ApiError(
        400,
        `Cannot modify a booking with status ${booking.bookingStatus}. Only PENDING or CONFIRMED bookings can be modified.`
      );
    }

    const datesChanged = payload.checkIn !== undefined || payload.checkOut !== undefined;
    const roomsChanged =
      (Array.isArray(payload.roomIds) && payload.roomIds.length > 0) ||
      (Array.isArray(payload.rooms) && payload.rooms.length > 0) ||
      Boolean(payload.categoryId);
    const mealPlanChanged = payload.mealPlan !== undefined;

    if (datesChanged || roomsChanged || mealPlanChanged) {
      const InvoiceModel = mongoose.models.Invoice;
      if (InvoiceModel) {
        const finalizedInvoice = await InvoiceModel.findOne({
          bookingId: booking._id,
          status: { $in: [INVOICE_STATUS.FINALIZED, INVOICE_STATUS.PAID] },
        })
          .session(session)
          .lean();
        if (finalizedInvoice) {
          throw new ApiError(
            400,
            'Cannot modify booking dates or rooms after an invoice has been finalized.'
          );
        }
      }
    }

    const nextAdults = payload.adults !== undefined ? Number(payload.adults) : booking.adults;
    const nextChildren = payload.children !== undefined ? Number(payload.children) : booking.children;
    if (!Number.isInteger(nextAdults) || nextAdults < 1) {
      throw new ApiError(400, 'adults must be a positive integer of at least 1.');
    }
    if (!Number.isInteger(nextChildren) || nextChildren < 0) {
      throw new ApiError(400, 'children must be a non-negative integer.');
    }

    const { checkInDate: nextCheckInDate, checkOutDate: nextCheckOutDate, numberOfNights } =
      normalizeStayDates(
        payload.checkIn !== undefined ? payload.checkIn : booking.checkIn,
        payload.checkOut !== undefined ? payload.checkOut : booking.checkOut
      );

    const existingBookingRooms = await BookingRoom.find({ bookingId: booking._id })
      .session(session)
      .lean();
    const previousRoomIds = existingBookingRooms.map((br) => br.roomId);

    const previousSnapshot = {
      checkIn: booking.checkIn,
      checkOut: booking.checkOut,
      roomIds: previousRoomIds.map(String),
      totalAmount: booking.totalAmount,
    };

    let allocatedEntries = [];
    if (roomsChanged) {
      allocatedEntries = await resolveRoomsToAllocate({
        tenantId,
        propertyId: booking.propertyId,
        checkInDate: nextCheckInDate,
        checkOutDate: nextCheckOutDate,
        payload,
        excludeBookingId: booking._id,
        session,
      });
    } else {
      const existingRooms = await Room.find({
        _id: { $in: previousRoomIds },
        tenantId,
        propertyId: booking.propertyId,
        isDeleted: false,
      })
        .session(session)
        .lean();

      if (existingRooms.length !== previousRoomIds.length) {
        throw new ApiError(409, 'One or more currently assigned rooms are no longer available.');
      }

      const roomDocMap = new Map(existingRooms.map((r) => [r._id.toString(), r]));
      allocatedEntries = existingBookingRooms.map((br) => {
        const roomDoc = roomDocMap.get(br.roomId.toString());
        if (datesChanged && [ROOM_STATUS.MAINTENANCE, ROOM_STATUS.BLOCKED].includes(roomDoc.status)) {
          throw new ApiError(
            409,
            `Room ${roomDoc.roomNumber} is currently ${roomDoc.status} and cannot be kept for modified dates.`
          );
        }
        return {
          room: roomDoc,
          mealPlan: payload.mealPlan || br.mealPlan || 'ROOM_ONLY',
        };
      });
    }

    const newRoomIds = allocatedEntries.map((e) => e.room._id);
    const lockRoomIds = [...new Set([...previousRoomIds.map(String), ...newRoomIds.map(String)])];

    if (datesChanged || roomsChanged) {
      await Room.updateMany(
        { _id: { $in: lockRoomIds } },
        { $inc: { bookingLockVersion: 1 } },
        sessionOpts(session)
      );

      const postLockUnavailable = await getUnavailableRoomIds({
        propertyId: booking.propertyId,
        checkInDate: nextCheckInDate,
        checkOutDate: nextCheckOutDate,
        excludeBookingId: booking._id,
        session,
      });
      const conflict = allocatedEntries.find((e) =>
        postLockUnavailable.has(e.room._id.toString())
      );
      if (conflict) {
        throw new ApiError(
          409,
          `Room ${conflict.room.roomNumber} is already booked for the requested dates.`
        );
      }
    }

    const { subtotal, bookingRoomPayloads, categoryIds } = await buildRoomPricingAndTotals({
      tenantId,
      propertyId: booking.propertyId,
      checkInDate: nextCheckInDate,
      checkOutDate: nextCheckOutDate,
      numberOfNights,
      allocatedEntries,
      adults: nextAdults,
      children: nextChildren,
      session,
    });

    booking.adults = nextAdults;
    booking.children = nextChildren;
    if (payload.specialRequests !== undefined) {
      booking.specialRequests = payload.specialRequests.trim();
    }

    let updatedBookingRooms = existingBookingRooms;
    if (datesChanged || roomsChanged || mealPlanChanged) {
      let discountAmount = 0;
      if (booking.couponId) {
        const coupon = await Coupon.findOne({
          _id: booking.couponId,
          tenantId,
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

      booking.checkIn = nextCheckInDate;
      booking.checkOut = nextCheckOutDate;
      booking.numberOfRooms = bookingRoomPayloads.length;
      booking.subtotal = subtotal;
      booking.discountAmount = discountAmount;
      booking.taxAmount = taxAmount;
      booking.totalAmount = totalAmount;

      await BookingRoom.deleteMany({ bookingId: booking._id }, sessionOpts(session));
      updatedBookingRooms = await BookingRoom.insertMany(
        bookingRoomPayloads.map((br) => ({
          ...br,
          bookingId: booking._id,
        })),
        sessionOpts(session)
      );
    }

    await booking.save(sessionOpts(session));

    if (datesChanged || roomsChanged || mealPlanChanged) {
      if (booking.bookingStatus === BOOKING_STATUS.CONFIRMED) {
        await ensureAndRecalculateFolio(booking._id, session);
        await syncRoomReservationState(lockRoomIds, session);
      }
    }

    await recordAuditLog(
      {
        tenantId,
        propertyId: booking.propertyId,
        userId: callerUser._id,
        action: 'BOOKING_UPDATED',
        entityType: 'Booking',
        entityId: booking._id,
        metadata: {
          updatedFields: Object.keys(payload),
          previous: previousSnapshot,
          current: {
            checkIn: booking.checkIn,
            checkOut: booking.checkOut,
            roomIds: newRoomIds.map(String),
            totalAmount: booking.totalAmount,
          },
        },
      },
      session
    );

    await notifyCustomerAndBroadcast({
      tenantId,
      propertyId: booking.propertyId,
      booking,
      guestId: booking.guestId,
      eventType: 'BOOKING_UPDATED',
      title: `Booking ${booking.bookingNumber} Updated`,
      message: `Your reservation ${booking.bookingNumber} (${booking.checkIn.toISOString().slice(0, 10)} → ${booking.checkOut.toISOString().slice(0, 10)}) was updated by the hotel.`,
      entityType: 'Booking',
      entityId: booking._id,
      socketEvent: 'booking:updated',
      socketPayload: { booking: booking.toJSON() },
      session,
    });

    return {
      booking: booking.toJSON(),
      bookingRooms: updatedBookingRooms,
    };
  });
}

export async function updateBookingStatus({
  bookingId,
  tenantId,
  status,
  callerUser,
  callerRole,
  membership,
}) {
  if (!isValidObjectId(bookingId)) throw new ApiError(400, 'Invalid booking ID format.');

  const booking = await Booking.findOne({ _id: bookingId, tenantId });
  if (!booking) throw new ApiError(404, 'Booking not found.');

  await assertPropertyAccess({
    propertyId: booking.propertyId,
    tenantId,
    callerUser,
    callerRole,
    membership,
  });

  const nextStatus = status.toUpperCase();
  if (nextStatus === booking.bookingStatus) {
    return { booking };
  }
  if (nextStatus === BOOKING_STATUS.CHECKED_IN || nextStatus === BOOKING_STATUS.CHECKED_OUT) {
    throw new ApiError(400, 'Use /api/frontdesk check-in and check-out endpoints for stay transitions.');
  }
  if (nextStatus === BOOKING_STATUS.CANCELLED) {
    throw new ApiError(
      400,
      'Direct cancellation via status update is not allowed. Use POST /api/bookings/:id/cancel.'
    );
  }

  const ALLOWED_STATUS_TRANSITIONS = {
    [BOOKING_STATUS.PENDING]: new Set([BOOKING_STATUS.CONFIRMED, BOOKING_STATUS.NO_SHOW]),
    [BOOKING_STATUS.CONFIRMED]: new Set([BOOKING_STATUS.PENDING, BOOKING_STATUS.NO_SHOW]),
  };

  const allowedNext = ALLOWED_STATUS_TRANSITIONS[booking.bookingStatus];
  if (!allowedNext || !allowedNext.has(nextStatus)) {
    throw new ApiError(
      400,
      `Invalid booking status transition from '${booking.bookingStatus}' to '${nextStatus}'.`
    );
  }

  booking.bookingStatus = nextStatus;
  await booking.save();

  const bookingRooms = await BookingRoom.find({ bookingId: booking._id }).select('roomId').lean();
  const roomIds = bookingRooms.map((br) => br.roomId);

  if (nextStatus === BOOKING_STATUS.CONFIRMED) {
    await ensureAndRecalculateFolio(booking._id);
  }
  await syncRoomReservationState(roomIds);

  await recordAuditLog({
    tenantId,
    propertyId: booking.propertyId,
    userId: callerUser._id,
    action: 'BOOKING_STATUS_UPDATED',
    entityType: 'Booking',
    entityId: booking._id,
    metadata: { bookingStatus: nextStatus },
  });

  await notifyCustomerAndBroadcast({
    tenantId,
    propertyId: booking.propertyId,
    booking,
    guestId: booking.guestId,
    eventType: 'BOOKING_STATUS_UPDATED',
    title: `Booking ${booking.bookingNumber} ${nextStatus === BOOKING_STATUS.CONFIRMED ? 'Confirmed' : nextStatus}`,
    message:
      nextStatus === BOOKING_STATUS.CONFIRMED
        ? `Great news! Your reservation ${booking.bookingNumber} has been confirmed by the hotel.`
        : `Reservation ${booking.bookingNumber} status updated to ${nextStatus}.`,
    entityType: 'Booking',
    entityId: booking._id,
    socketEvent: 'booking:updated',
    socketPayload: { booking: booking.toJSON() },
  });

  return { booking: booking.toJSON() };
}

export async function cancelBooking({
  bookingId,
  tenantId = null,
  reason = '',
  callerUser,
  callerRole = null,
  membership = null,
}) {
  if (!isValidObjectId(bookingId)) throw new ApiError(400, 'Invalid booking ID format.');

  const isCustomer = callerUser.accountType === ACCOUNT_TYPES.CUSTOMER;
  const query = isCustomer
    ? { _id: bookingId, customerUserId: callerUser._id }
    : { _id: bookingId, tenantId };

  const booking = await Booking.findOne(query);
  if (!booking) {
    throw new ApiError(404, 'Booking not found.');
  }

  if (!isCustomer) {
    await assertPropertyAccess({
      propertyId: booking.propertyId,
      tenantId: booking.tenantId,
      callerUser,
      callerRole,
      membership,
    });
  }

  if ([BOOKING_STATUS.CHECKED_IN, BOOKING_STATUS.CHECKED_OUT, BOOKING_STATUS.CANCELLED].includes(booking.bookingStatus)) {
    throw new ApiError(400, `Booking in status '${booking.bookingStatus}' cannot be cancelled.`);
  }

  const cancellationReason =
    reason?.trim() || (isCustomer ? 'Cancelled by customer' : 'Cancelled by staff');

  const updatedBooking = await Booking.findOneAndUpdate(
    {
      ...query,
      bookingStatus: {
        $nin: [BOOKING_STATUS.CHECKED_IN, BOOKING_STATUS.CHECKED_OUT, BOOKING_STATUS.CANCELLED],
      },
    },
    {
      $set: {
        bookingStatus: BOOKING_STATUS.CANCELLED,
        cancelledAt: new Date(),
        cancellationReason,
      },
    },
    { returnDocument: 'after' }
  );

  if (!updatedBooking) {
    const latest = await Booking.findOne(query).select('bookingStatus').lean();
    throw new ApiError(
      400,
      `Booking in status '${latest?.bookingStatus || booking.bookingStatus}' cannot be cancelled.`
    );
  }

  const bookingRooms = await BookingRoom.find({ bookingId: updatedBooking._id }).select('roomId').lean();
  await syncRoomReservationState(bookingRooms.map((br) => br.roomId));

  if (updatedBooking.couponId) {
    await Coupon.updateOne(
      { _id: updatedBooking.couponId, usedCount: { $gt: 0 } },
      { $inc: { usedCount: -1 } }
    );
  }

  const cancelGuest = updatedBooking.guestId
    ? await mongoose.models.Guest.findById(updatedBooking.guestId).select('email phone name').lean()
    : null;

  await createNotification({
    tenantId: updatedBooking.tenantId,
    propertyId: updatedBooking.propertyId,
    eventType: 'BOOKING_CANCELLED',
    title: `Booking ${updatedBooking.bookingNumber} Cancelled`,
    message: `Booking ${updatedBooking.bookingNumber} has been cancelled. Reason: ${updatedBooking.cancellationReason}`,
    entityType: 'Booking',
    entityId: updatedBooking._id,
    idempotencyKey: `booking:${updatedBooking._id}:cancelled`,
    recipientEmail: cancelGuest?.email || null,
    recipientPhone: cancelGuest?.phone || null,
    templateData: {
      bookingNumber: updatedBooking.bookingNumber,
      reason: updatedBooking.cancellationReason,
    },
  });

  await notifyCustomerAndBroadcast({
    tenantId: updatedBooking.tenantId,
    propertyId: updatedBooking.propertyId,
    booking: updatedBooking,
    guestId: updatedBooking.guestId,
    email: cancelGuest?.email || null,
    eventType: 'BOOKING_CANCELLED',
    title: `Booking ${updatedBooking.bookingNumber} Cancelled`,
    message: `Your reservation ${updatedBooking.bookingNumber} has been cancelled. Reason: ${updatedBooking.cancellationReason}`,
    entityType: 'Booking',
    entityId: updatedBooking._id,
    idempotencyKey: `customer:booking:${updatedBooking._id}:cancelled`,
    socketEvent: 'booking:updated',
    socketPayload: { booking: updatedBooking.toJSON() },
  });

  await recordAuditLog({
    tenantId: updatedBooking.tenantId,
    propertyId: updatedBooking.propertyId,
    userId: callerUser._id,
    action: 'BOOKING_CANCELLED',
    entityType: 'Booking',
    entityId: updatedBooking._id,
    metadata: { bookingNumber: updatedBooking.bookingNumber, reason: updatedBooking.cancellationReason },
  });

  return { booking: updatedBooking.toJSON() };
}

export async function getBookingRooms({ bookingId, tenantId, callerUser, callerRole, membership }) {
  const { rooms } = await getBookingById({
    bookingId,
    tenantId,
    callerUser,
    callerRole,
    membership,
  });
  return { rooms };
}

export async function getBookingsCalendar({ tenantId, callerUser, callerRole, membership, query }) {
  const startDate = query.startDate ? new Date(query.startDate) : new Date();
  const endDate = query.endDate
    ? new Date(query.endDate)
    : new Date(startDate.getTime() + 30 * 24 * 60 * 60 * 1000);

  const filter = {
    tenantId,
    bookingStatus: { $in: [BOOKING_STATUS.PENDING, BOOKING_STATUS.CONFIRMED, BOOKING_STATUS.CHECKED_IN] },
    checkIn: { $lt: endDate },
    checkOut: { $gt: startDate },
  };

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

  const bookings = await Booking.find(filter)
    .populate({ path: 'guestId', select: 'name phone' })
    .populate({ path: 'propertyId', select: 'name code' })
    .sort({ checkIn: 1 })
    .limit(500)
    .lean();

  return { startDate, endDate, bookings };
}

export async function listCustomerBookings({ customerUserId, query }) {
  const { page, limit, skip } = parsePagination(query);
  const filter = { customerUserId };
  if (query.bookingStatus) filter.bookingStatus = query.bookingStatus.toUpperCase();

  const [rawCustomerBookings, total] = await Promise.all([
    Booking.find(filter)
      .populate({ path: 'propertyId', select: 'name hotelName slug city address' })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Booking.countDocuments(filter),
  ]);

  const bookings = await attachFolioSummariesToBookings(rawCustomerBookings);

  return {
    bookings,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
  };
}

export async function getCustomerBookingById({ bookingId, customerUserId }) {
  if (!isValidObjectId(bookingId)) throw new ApiError(400, 'Invalid booking ID format.');

  const booking = await Booking.findOne({ _id: bookingId, customerUserId })
    .populate({ path: 'guestId', select: 'name email phone' })
    .populate({ path: 'propertyId', select: 'name hotelName slug city address checkInTime checkOutTime' })
    .lean();

  if (!booking) throw new ApiError(404, 'Booking not found.');

  const rooms = await BookingRoom.find({ bookingId: booking._id })
    .populate({ path: 'roomId', select: 'roomNumber floor' })
    .populate({ path: 'categoryId', select: 'name' })
    .lean();

  const [enrichedBooking] = await attachFolioSummariesToBookings([booking]);
  return { booking: enrichedBooking, rooms };
}
