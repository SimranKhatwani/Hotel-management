/**
 * Dining & Room Service Order Engine.
 * Handles server-authoritative dish pricing, serving size selection, customization validation,
 * customer Room Service ordering (with verified stay + idempotent folio integration),
 * staff Restaurant Order entry (mandatory section + table validation + separate Restaurant Bill),
 * strict order lifecycle transitions, audit logs, and cancellation/reversal handling.
 */
import crypto from 'node:crypto';
import mongoose from 'mongoose';
import {
  Booking,
  BookingRoom,
  DiningOrder,
  DiningTable,
  Folio,
  FolioCharge,
  Guest,
  MENU_SECTIONS,
  MenuItem,
  Property,
  RestaurantBill,
  TableReservation,
  DINING_ORDER_STATUS,
  DINING_ORDER_TYPES,
  DINING_PAYMENT_STATUS,
  RESTAURANT_BILL_METHODS,
} from '../models/index.js';
import { ApiError } from '../utils/apiError.js';
import {
  ACCOUNT_TYPES,
  BOOKING_STATUS,
  ENTITY_STATUS,
  FOLIO_CHARGE_TYPES,
} from '../utils/constants.js';
import {
  assertPropertyAccess,
  getAccessibleBranchFilter,
  isValidObjectId,
  parsePagination,
} from '../utils/rbacHelpers.js';
import { sessionOpts, withTransaction } from '../utils/transactionHelper.js';
import { emitToProperty, emitToUser } from '../realtime/socket.js';
import { recordAuditLog } from './audit.service.js';
import { ensureAndRecalculateFolio, round2, SERVICE_GST_RATE } from './folio.service.js';
import { createNotification, notifyCustomerAndBroadcast } from './notification.service.js';

function generateNumber(prefix) {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const rand = crypto.randomInt(1000, 9999);
  return `${prefix}-${datePart}-${rand}`;
}

function parseMinutesHHMM(hhmm) {
  const m = String(hhmm || '').trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h < 0 || h > 23 || min < 0 || min > 59) return null;
  return h * 60 + min;
}

function isWithinTimeWindow(startTime, endTime, date = new Date()) {
  const start = parseMinutesHHMM(startTime);
  const end = parseMinutesHHMM(endTime);
  if (start === null || end === null) return true;
  const nowMin = date.getHours() * 60 + date.getMinutes();
  if (start <= end) {
    return nowMin >= start && nowMin <= end;
  }
  return nowMin >= start || nowMin <= end;
}

function toLocalDateKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getStayDateWindow(checkIn, checkOut, now = new Date()) {
  const todayKey = toLocalDateKey(now);
  const checkInKey = checkIn ? new Date(checkIn).toISOString().slice(0, 10) : null;
  const checkOutKey = checkOut ? new Date(checkOut).toISOString().slice(0, 10) : null;
  const notStarted = Boolean(checkInKey && todayKey < checkInKey);
  const hasEnded = Boolean(checkOutKey && todayKey > checkOutKey);
  return {
    todayKey,
    checkInKey,
    checkOutKey,
    notStarted,
    hasEnded,
    withinStay: !notStarted && !hasEnded,
  };
}

const ROOM_SERVICE_TRANSITIONS = Object.freeze({
  [DINING_ORDER_STATUS.PENDING]: new Set([DINING_ORDER_STATUS.ACCEPTED, DINING_ORDER_STATUS.CANCELLED]),
  [DINING_ORDER_STATUS.ACCEPTED]: new Set([DINING_ORDER_STATUS.PREPARING, DINING_ORDER_STATUS.CANCELLED]),
  [DINING_ORDER_STATUS.PREPARING]: new Set([DINING_ORDER_STATUS.READY, DINING_ORDER_STATUS.CANCELLED]),
  [DINING_ORDER_STATUS.READY]: new Set([DINING_ORDER_STATUS.OUT_FOR_DELIVERY, DINING_ORDER_STATUS.DELIVERED]),
  [DINING_ORDER_STATUS.OUT_FOR_DELIVERY]: new Set([DINING_ORDER_STATUS.DELIVERED]),
  [DINING_ORDER_STATUS.DELIVERED]: new Set([DINING_ORDER_STATUS.COMPLETED]),
  [DINING_ORDER_STATUS.COMPLETED]: new Set(),
  [DINING_ORDER_STATUS.CANCELLED]: new Set(),
});

const RESTAURANT_TRANSITIONS = Object.freeze({
  [DINING_ORDER_STATUS.PENDING]: new Set([DINING_ORDER_STATUS.ACCEPTED, DINING_ORDER_STATUS.CANCELLED]),
  [DINING_ORDER_STATUS.ACCEPTED]: new Set([DINING_ORDER_STATUS.PREPARING, DINING_ORDER_STATUS.CANCELLED]),
  [DINING_ORDER_STATUS.PREPARING]: new Set([DINING_ORDER_STATUS.READY, DINING_ORDER_STATUS.CANCELLED]),
  [DINING_ORDER_STATUS.READY]: new Set([DINING_ORDER_STATUS.DELIVERED, DINING_ORDER_STATUS.COMPLETED]),
  [DINING_ORDER_STATUS.DELIVERED]: new Set([DINING_ORDER_STATUS.COMPLETED]),
  [DINING_ORDER_STATUS.COMPLETED]: new Set(),
  [DINING_ORDER_STATUS.CANCELLED]: new Set(),
});

/**
 * Validates and resolves authoritative menu prices, serving sizes, and customizations from MongoDB.
 */
async function buildAuthoritativeOrderItems({
  tenantId,
  propertyId,
  rawItems,
  expectedSection = null,
  requireRoomService = false,
  session = null,
}) {
  if (!Array.isArray(rawItems) || rawItems.length === 0) {
    throw new ApiError(400, 'Select at least one menu item to place an order.');
  }

  const menuItemIds = rawItems.map((entry) => entry?.menuItemId).filter(Boolean);
  if (menuItemIds.some((id) => !isValidObjectId(id))) {
    throw new ApiError(400, 'One or more menuItemId values are invalid.');
  }

  const menuDocs = await MenuItem.find({
    _id: { $in: menuItemIds },
    tenantId,
    propertyId,
    status: ENTITY_STATUS.ACTIVE,
    isArchived: false,
    isPublished: true,
    isAvailable: true,
  })
    .session(session)
    .lean();

  const docsById = new Map(menuDocs.map((doc) => [String(doc._id), doc]));
  const snapshots = [];
  let subtotal = 0;

  for (const entry of rawItems) {
    const doc = docsById.get(String(entry.menuItemId));
    if (!doc) {
      throw new ApiError(404, 'One of the selected dishes is unavailable or unpublished.');
    }
    if (expectedSection && doc.section !== expectedSection) {
      throw new ApiError(400, `Dish '${doc.name}' does not belong to the ${expectedSection} menu.`);
    }
    if (requireRoomService && !doc.roomServiceAvailable) {
      throw new ApiError(400, `Dish '${doc.name}' is not enabled for Room Service.`);
    }
    if (
      requireRoomService &&
      doc.availableFrom &&
      doc.availableTo &&
      !isWithinTimeWindow(doc.availableFrom, doc.availableTo)
    ) {
      throw new ApiError(
        400,
        `Dish '${doc.name}' is only available between ${doc.availableFrom} and ${doc.availableTo}.`
      );
    }

    const quantity = Number(entry.quantity || 1);
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 50) {
      throw new ApiError(400, `Invalid quantity for '${doc.name}' (must be 1–50).`);
    }

    const availableServings = (doc.servingOptions || []).filter((opt) => opt.isAvailable !== false);
    const requestedServing =
      availableServings.find((opt) => entry.servingOptionId && String(opt._id) === String(entry.servingOptionId))
      || availableServings.find((opt) => entry.servingName && opt.name.toLowerCase() === String(entry.servingName).trim().toLowerCase())
      || availableServings.find((opt) => opt.isDefault)
      || availableServings[0];

    if (!requestedServing) {
      throw new ApiError(400, `No available serving size found for '${doc.name}'.`);
    }

    // Validate selected customization add-ons against each group's constraints
    const selectedAddonRefs = Array.isArray(entry.addonOptionIds)
      ? entry.addonOptionIds.map(String)
      : Array.isArray(entry.addons)
      ? entry.addons.map((a) => String(a?.optionId || a?._id || a || '')).filter(Boolean)
      : [];
    const selectedSet = new Set(selectedAddonRefs);
    const resolvedAddons = [];

    for (const group of doc.customizationGroups || []) {
      const availOptions = (group.options || []).filter((opt) => opt.isAvailable !== false);
      const chosenInGroup = availOptions.filter((opt) => selectedSet.has(String(opt._id)));
      const minRequired = group.isRequired ? Math.max(1, Number(group.minSelections || 1)) : Number(group.minSelections || 0);
      const maxAllowed = Math.max(1, Number(group.maxSelections || availOptions.length || 1));

      if (chosenInGroup.length < minRequired) {
        throw new ApiError(
          400,
          `Select at least ${minRequired} option(s) in '${group.name}' for '${doc.name}'.`
        );
      }
      if (chosenInGroup.length > maxAllowed) {
        throw new ApiError(
          400,
          `You can select at most ${maxAllowed} option(s) in '${group.name}' for '${doc.name}'.`
        );
      }
      for (const opt of chosenInGroup) {
        resolvedAddons.push({
          groupId: group._id,
          groupName: group.name,
          optionId: opt._id,
          name: opt.name,
          additionalPrice: round2(opt.additionalPrice || 0),
        });
      }
    }

    const unitPrice = round2(requestedServing.price);
    const addonsTotalPerUnit = round2(
      resolvedAddons.reduce((sum, a) => sum + Number(a.additionalPrice || 0), 0)
    );
    const lineSubtotal = round2((unitPrice + addonsTotalPerUnit) * quantity);
    subtotal = round2(subtotal + lineSubtotal);

    const specialInstructions = doc.allowSpecialInstructions === false
      ? ''
      : String(entry.specialInstructions || '').trim().slice(0, 500);

    snapshots.push({
      menuItemId: doc._id,
      name: doc.name,
      imageUrl: doc.imageUrl || '',
      foodType: doc.foodType || 'VEGETARIAN',
      section: doc.section,
      servingOptionId: requestedServing._id,
      servingName: requestedServing.name,
      unitPrice,
      addons: resolvedAddons,
      addonsTotalPerUnit,
      quantity,
      lineSubtotal,
      specialInstructions,
    });
  }

  const taxRate = SERVICE_GST_RATE;
  const taxAmount = round2(subtotal * taxRate);
  const totalAmount = round2(subtotal + taxAmount);
  return { items: snapshots, subtotal, taxRate, taxAmount, totalAmount };
}

/**
 * Posts a Room Service order charge idempotently to the booking folio once.
 */
async function postDiningOrderToFolioIdempotent({ order, bookingId, descriptionPrefix, session = null }) {
  if (order.folioPosted && order.folioChargeId) {
    return order.folioChargeId;
  }

  const existingCharge = await FolioCharge.findOne({
    referenceId: order._id,
    chargeType: FOLIO_CHARGE_TYPES.DINING,
  }).session(session);
  if (existingCharge) {
    order.folioPosted = true;
    order.folioChargeId = existingCharge._id;
    order.paymentStatus = DINING_PAYMENT_STATUS.CHARGED_TO_ROOM;
    await order.save(sessionOpts(session));
    return existingCharge._id;
  }

  const { folio } = await ensureAndRecalculateFolio(bookingId, session);
  const itemsLabel = (order.items || [])
    .map((item) => `${item.quantity}x ${item.name} (${item.servingName})`)
    .join(', ')
    .slice(0, 220);

  const [createdCharge] = await FolioCharge.create(
    [
      {
        folioId: folio._id,
        chargeType: FOLIO_CHARGE_TYPES.DINING,
        baseAmount: round2(order.subtotal + (order.serviceChargeAmount || 0)),
        taxAmount: order.taxAmount,
        amount: order.totalAmount,
        description: `${descriptionPrefix} #${order.orderNumber}: ${itemsLabel}`,
        referenceId: order._id,
      },
    ],
    sessionOpts(session)
  );

  order.folioPosted = true;
  order.folioChargeId = createdCharge._id;
  order.paymentStatus = DINING_PAYMENT_STATUS.CHARGED_TO_ROOM;
  await order.save(sessionOpts(session));
  await ensureAndRecalculateFolio(bookingId, session);
  return createdCharge._id;
}

/**
 * Lists active CHECKED_IN stays belonging to a customer with allocated rooms for Room Service checkout.
 */
export async function listCustomerEligibleBookings({ customerUserId }) {
  const bookings = await Booking.find({
    customerUserId,
    bookingStatus: {
      $in: [
        BOOKING_STATUS.CHECKED_IN,
        BOOKING_STATUS.CONFIRMED,
        BOOKING_STATUS.PENDING,
        BOOKING_STATUS.CHECKED_OUT,
      ],
    },
  })
    .populate({
      path: 'propertyId',
      select: 'name hotelName city state address phone GSTIN slug status isPublished roomServiceSettings',
    })
    .populate({ path: 'guestId', select: 'name phone email' })
    .sort({ checkIn: -1 })
    .limit(20)
    .lean();

  const bookingIds = bookings.map((b) => b._id);
  const [bookingRooms, folios, rsOrders] = await Promise.all([
    bookingIds.length
      ? BookingRoom.find({ bookingId: { $in: bookingIds } })
          .populate({ path: 'roomId', select: 'roomNumber floor status' })
          .lean()
      : Promise.resolve([]),
    bookingIds.length
      ? Folio.find({ bookingId: { $in: bookingIds } })
          .select('bookingId totalCharges totalPaid balanceDue status')
          .lean()
      : Promise.resolve([]),
    bookingIds.length
      ? DiningOrder.find({
          bookingId: { $in: bookingIds },
          orderType: DINING_ORDER_TYPES.ROOM_SERVICE,
          status: { $ne: DINING_ORDER_STATUS.CANCELLED },
        })
          .select('bookingId totalAmount paymentStatus')
          .lean()
      : Promise.resolve([]),
  ]);

  const roomsByBooking = new Map();
  for (const br of bookingRooms) {
    const key = String(br.bookingId);
    const list = roomsByBooking.get(key) || [];
    if (br.roomId) list.push(br.roomId);
    roomsByBooking.set(key, list);
  }
  const folioByBooking = new Map(folios.map((f) => [String(f.bookingId), f]));
  const rsTotalByBooking = new Map();
  for (const ord of rsOrders) {
    const key = String(ord.bookingId);
    rsTotalByBooking.set(key, round2((rsTotalByBooking.get(key) || 0) + Number(ord.totalAmount || 0)));
  }

  return bookings
    .filter((b) => b.propertyId?.status === ENTITY_STATUS.ACTIVE && b.propertyId?.isPublished)
    .map((b) => {
      const assignedRooms = roomsByBooking.get(String(b._id)) || [];
      const rsSettings = b.propertyId?.roomServiceSettings || {
        enabled: true,
        startTime: '00:00',
        endTime: '23:59',
        minOrderAmount: 0,
        serviceChargeRate: 0,
      };
      const rsEnabled = rsSettings.enabled !== false;
      const withinOperatingHours = isWithinTimeWindow(rsSettings.startTime, rsSettings.endTime);
      const isCheckedIn = b.bookingStatus === BOOKING_STATUS.CHECKED_IN;
      const isCheckedOut = b.bookingStatus === BOOKING_STATUS.CHECKED_OUT;
      const stayWindow = getStayDateWindow(b.checkIn, b.checkOut);

      let accessStatus = 'PRE_CHECKIN';
      if (isCheckedOut) accessStatus = 'CHECKED_OUT';
      else if (isCheckedIn && stayWindow.hasEnded) accessStatus = 'STAY_ENDED';
      else if (isCheckedIn && stayWindow.notStarted) accessStatus = 'PRE_CHECKIN';
      else if (isCheckedIn && !assignedRooms.length) accessStatus = 'NO_ROOM_ALLOCATED';
      else if (isCheckedIn && !rsEnabled) accessStatus = 'PROPERTY_DISABLED';
      else if (isCheckedIn && !withinOperatingHours) accessStatus = 'OUTSIDE_HOURS';
      else if (isCheckedIn) accessStatus = 'ACTIVE';

      const folio = folioByBooking.get(String(b._id));
      return {
        _id: b._id,
        bookingNumber: b.bookingNumber,
        bookingStatus: b.bookingStatus,
        checkIn: b.checkIn,
        checkOut: b.checkOut,
        propertyId: b.propertyId,
        guestId: b.guestId,
        rooms: assignedRooms,
        roomNumbers: assignedRooms.map((r) => r.roomNumber).filter(Boolean),
        roomServiceSettings: rsSettings,
        withinOperatingHours,
        stayDateEnded: stayWindow.hasEnded,
        stayNotStarted: stayWindow.notStarted,
        accessStatus,
        eligibleForRoomService:
          isCheckedIn && stayWindow.withinStay && assignedRooms.length > 0 && rsEnabled,
        folioSummary: {
          totalCharges: folio?.totalCharges ?? b.totalAmount ?? 0,
          totalPaid: folio?.totalPaid ?? 0,
          balanceDue: folio?.balanceDue ?? 0,
          roomServiceChargesTotal: rsTotalByBooking.get(String(b._id)) || 0,
        },
      };
    });
}

/**
 * Creates a Room Service order for a verified guest stay (Customer Website / Mobile / Staff).
 * Automatically links Guest, Booking, Property, Room, posts charge idempotently to Folio,
 * and broadcasts real-time updates.
 */
export async function createRoomServiceOrder({
  callerUser,
  callerRole = null,
  membership = null,
  tenantId = null,
  payload,
}) {
  const isCustomer = callerUser.accountType === ACCOUNT_TYPES.CUSTOMER;
  if (!isValidObjectId(payload.bookingId)) {
    throw new ApiError(400, 'Select a valid active booking for Room Service.');
  }

  return withTransaction(async (session) => {
    const bookingQuery = isCustomer
      ? { _id: payload.bookingId, customerUserId: callerUser._id }
      : { _id: payload.bookingId, tenantId };
    const booking = await Booking.findOne(bookingQuery).session(session);
    if (!booking) {
      throw new ApiError(404, 'Booking not found or you are not authorized to order for this room.');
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

    const property = await Property.findById(booking.propertyId).session(session).lean();
    if (!property || property.status !== ENTITY_STATUS.ACTIVE || (isCustomer && !property.isPublished)) {
      throw new ApiError(400, 'This hotel property is not currently accepting Room Service orders.');
    }

    const rsSettings = property.roomServiceSettings || {};
    if (rsSettings.enabled === false) {
      throw new ApiError(403, 'Room Service is currently disabled for this property.');
    }
    if (
      isCustomer &&
      rsSettings.startTime &&
      rsSettings.endTime &&
      !isWithinTimeWindow(rsSettings.startTime, rsSettings.endTime)
    ) {
      throw new ApiError(
        400,
        `Room Service is available only during operating hours (${rsSettings.startTime} – ${rsSettings.endTime}).`
      );
    }

    if (booking.bookingStatus !== BOOKING_STATUS.CHECKED_IN) {
      throw new ApiError(
        403,
        booking.bookingStatus === BOOKING_STATUS.CHECKED_OUT
          ? 'Your stay has been checked out. New Room Service orders are disabled.'
          : 'Room Service will be available after you check in.'
      );
    }

    const stayWindow = getStayDateWindow(booking.checkIn, booking.checkOut);
    if (isCustomer && stayWindow.hasEnded) {
      throw new ApiError(
        403,
        `Your booked stay (${stayWindow.checkInKey} to ${stayWindow.checkOutKey}) has ended. Please contact Front Desk before ordering Room Service.`
      );
    }
    if (isCustomer && stayWindow.notStarted) {
      throw new ApiError(
        403,
        `Room Service becomes available on your check-in date (${stayWindow.checkInKey}).`
      );
    }

    const bookingRooms = await BookingRoom.find({ bookingId: booking._id })
      .populate({ path: 'roomId', select: 'roomNumber' })
      .session(session)
      .lean();
    if (!bookingRooms.length || !bookingRooms[0]?.roomId?._id) {
      throw new ApiError(400, 'No allocated room was found on this booking for Room Service.');
    }

    const requestedRoom = payload.roomId
      ? bookingRooms.find((br) => String(br.roomId?._id) === String(payload.roomId))
      : bookingRooms[0];
    if (!requestedRoom) {
      throw new ApiError(403, 'You can only place Room Service orders for your allocated room.');
    }

    const idempotencyKey = payload.idempotencyKey ? String(payload.idempotencyKey).trim() : null;
    if (idempotencyKey) {
      const existing = await DiningOrder.findOne({
        tenantId: booking.tenantId,
        idempotencyKey,
      }).session(session);
      if (existing) {
        return { order: existing.toJSON(), duplicate: true };
      }
    }

    const pricing = await buildAuthoritativeOrderItems({
      tenantId: booking.tenantId,
      propertyId: booking.propertyId,
      rawItems: payload.items,
      requireRoomService: true,
      session,
    });

    const minOrderAmount = Number(rsSettings.minOrderAmount || 0);
    if (isCustomer && minOrderAmount > 0 && pricing.subtotal < minOrderAmount) {
      throw new ApiError(
        400,
        `Minimum order subtotal for Room Service at this property is INR ${minOrderAmount}.`
      );
    }

    const serviceChargeRate = Math.max(0, Number(rsSettings.serviceChargeRate || 0));
    const serviceChargeAmount = round2(pricing.subtotal * (serviceChargeRate / 100));
    const taxAmount = round2((pricing.subtotal + serviceChargeAmount) * pricing.taxRate);
    const totalAmount = round2(pricing.subtotal + serviceChargeAmount + taxAmount);

    const guest = booking.guestId
      ? await Guest.findById(booking.guestId).select('name email phone').session(session).lean()
      : null;

    let order = null;
    for (let attempt = 0; attempt < 5; attempt += 1) {
      try {
        const [created] = await DiningOrder.create(
          [
            {
              tenantId: booking.tenantId,
              propertyId: booking.propertyId,
              orderNumber: generateNumber('RS'),
              orderType: DINING_ORDER_TYPES.ROOM_SERVICE,
              section: pricing.items[0]?.section || 'DINING',
              bookingId: booking._id,
              guestId: booking.guestId,
              customerUserId: booking.customerUserId || (isCustomer ? callerUser._id : null),
              roomId: requestedRoom.roomId._id,
              roomNumber: requestedRoom.roomId.roomNumber,
              guestName: guest?.name || callerUser.name || 'In-House Guest',
              items: pricing.items,
              specialInstructions: String(payload.specialInstructions || '').trim().slice(0, 1000),
              subtotal: pricing.subtotal,
              serviceChargeRate,
              serviceChargeAmount,
              taxRate: pricing.taxRate,
              taxAmount,
              totalAmount,
              billNumber: generateNumber('RSB'),
              status: DINING_ORDER_STATUS.PENDING,
              statusHistory: [
                {
                  status: DINING_ORDER_STATUS.PENDING,
                  changedBy: callerUser._id,
                  changedByName: callerUser.name || 'Guest',
                  note: isCustomer ? 'Placed by guest' : 'Placed by staff for room',
                },
              ],
              paymentStatus: DINING_PAYMENT_STATUS.UNPAID,
              idempotencyKey,
              createdBy: callerUser._id,
              createdByName: callerUser.name || guest?.name || 'Guest',
            },
          ],
          sessionOpts(session)
        );
        order = created;
        break;
      } catch (err) {
        if (err?.code === 11000 && err?.keyPattern?.orderNumber && attempt < 4) continue;
        throw err;
      }
    }

    await postDiningOrderToFolioIdempotent({
      order,
      bookingId: booking._id,
      descriptionPrefix: 'Room Service',
      session,
    });

    const serialized = order.toJSON();
    await recordAuditLog(
      {
        tenantId: booking.tenantId,
        propertyId: booking.propertyId,
        userId: callerUser._id,
        action: 'ROOM_SERVICE_ORDER_CREATED',
        entityType: 'DiningOrder',
        entityId: order._id,
        metadata: {
          orderNumber: order.orderNumber,
          bookingId: booking._id,
          roomNumber: order.roomNumber,
          totalAmount: order.totalAmount,
        },
      },
      session
    );

    await createNotification(
      {
        tenantId: booking.tenantId,
        propertyId: booking.propertyId,
        eventType: 'ROOM_SERVICE_ORDER_CREATED',
        title: `Room Service #${order.orderNumber} (Room ${order.roomNumber})`,
        message: `${order.guestName} ordered ${order.items.length} item(s) totaling INR ${order.totalAmount}.`,
        entityType: 'DiningOrder',
        entityId: order._id,
        idempotencyKey: `dining-order:${order._id}:created`,
      },
      session
    );

    emitToProperty(
      { tenantId: booking.tenantId, propertyId: booking.propertyId },
      'dining-order:updated',
      { order: serialized }
    );
    emitToProperty(
      { tenantId: booking.tenantId, propertyId: booking.propertyId },
      'folio:updated',
      { bookingId: booking._id }
    );
    if (booking.customerUserId) {
      await notifyCustomerAndBroadcast({
        tenantId: booking.tenantId,
        propertyId: booking.propertyId,
        userId: booking.customerUserId,
        guestId: booking.guestId,
        eventType: 'ROOM_SERVICE_ORDER_PLACED',
        title: `Room Service Order #${order.orderNumber} Placed`,
        message: `Your Room Service order for Room ${order.roomNumber} (INR ${order.totalAmount}) has been sent to the kitchen.`,
        entityType: 'DiningOrder',
        entityId: order._id,
        idempotencyKey: `customer:dining-order:${order._id}:created`,
        session,
      });
      emitToUser(booking.customerUserId, 'dining-order:updated', { order: serialized });
      emitToUser(booking.customerUserId, 'booking:updated', { bookingId: booking._id });
    }

    return { order: serialized };
  });
}

/**
 * Staff-only Restaurant Order creation (Dining, High Tea, or Poolside Dining).
 * Validates mandatory section + table against property branch tables, generates a separate RestaurantBill,
 * and intentionally does NOT post automatically to room folio.
 */
export async function createRestaurantOrder({ tenantId, propertyId, payload, callerUser }) {
  const section = String(payload.section || '').trim().toUpperCase();
  if (!MENU_SECTIONS.includes(section)) {
    throw new ApiError(400, 'Select a valid dining section (DINING, HIGH_TEA, or POOLSIDE_DINING).');
  }

  let table = null;
  if (payload.tableId) {
    if (!isValidObjectId(payload.tableId)) throw new ApiError(400, 'Invalid tableId format.');
    table = await DiningTable.findOne({
      _id: payload.tableId,
      tenantId,
      propertyId,
      section,
      status: ENTITY_STATUS.ACTIVE,
    }).lean();
  } else if (payload.tableNumber) {
    const num = String(payload.tableNumber).trim();
    table = await DiningTable.findOne({
      tenantId,
      propertyId,
      section,
      tableNumber: { $regex: `^${num.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, $options: 'i' },
      status: ENTITY_STATUS.ACTIVE,
    }).lean();
  }

  if (!table) {
    throw new ApiError(
      400,
      `Table not found in ${section} for this branch. Select or configure a valid table first.`
    );
  }

  let reservation = null;
  if (payload.reservationId) {
    if (!isValidObjectId(payload.reservationId)) throw new ApiError(400, 'Invalid reservationId.');
    reservation = await TableReservation.findOne({
      _id: payload.reservationId,
      tenantId,
      propertyId,
    }).lean();
    if (!reservation) throw new ApiError(404, 'Table reservation not found in this branch.');
  }

  let guest = null;
  if (payload.guestId) {
    if (!isValidObjectId(payload.guestId)) throw new ApiError(400, 'Invalid guestId.');
    guest = await Guest.findOne({ _id: payload.guestId, tenantId }).select('name').lean();
    if (!guest) throw new ApiError(404, 'Guest not found.');
  }

  return withTransaction(async (session) => {
    const idempotencyKey = payload.idempotencyKey ? String(payload.idempotencyKey).trim() : null;
    if (idempotencyKey) {
      const existing = await DiningOrder.findOne({ tenantId, idempotencyKey }).session(session);
      if (existing) {
        const bill = existing.billId ? await RestaurantBill.findById(existing.billId).session(session) : null;
        return { order: existing.toJSON(), bill: bill?.toJSON() || null, duplicate: true };
      }
    }

    const pricing = await buildAuthoritativeOrderItems({
      tenantId,
      propertyId,
      rawItems: payload.items,
      expectedSection: section,
      requireRoomService: false,
      session,
    });

    const guestDisplay =
      String(payload.guestName || '').trim()
      || guest?.name
      || reservation?.guestName
      || `Walk-in (Table ${table.tableNumber})`;

    let order = null;
    for (let attempt = 0; attempt < 5; attempt += 1) {
      try {
        const [created] = await DiningOrder.create(
          [
            {
              tenantId,
              propertyId,
              orderNumber: generateNumber('RST'),
              orderType: DINING_ORDER_TYPES.RESTAURANT,
              section,
              tableId: table._id,
              tableNumber: table.tableNumber,
              reservationId: reservation?._id || null,
              guestId: guest?._id || reservation?.guestId || null,
              guestName: guestDisplay,
              items: pricing.items,
              specialInstructions: String(payload.specialInstructions || '').trim().slice(0, 1000),
              subtotal: pricing.subtotal,
              serviceChargeRate: 0,
              serviceChargeAmount: 0,
              taxRate: pricing.taxRate,
              taxAmount: pricing.taxAmount,
              totalAmount: pricing.totalAmount,
              status: DINING_ORDER_STATUS.PENDING,
              statusHistory: [
                {
                  status: DINING_ORDER_STATUS.PENDING,
                  changedBy: callerUser._id,
                  changedByName: callerUser.name || 'Restaurant Staff',
                  note: `Created by ${callerUser.name || 'Staff'} for ${section} Table ${table.tableNumber}`,
                },
              ],
              paymentStatus: DINING_PAYMENT_STATUS.UNPAID,
              folioPosted: false,
              idempotencyKey,
              createdBy: callerUser._id,
              createdByName: callerUser.name || 'Restaurant Staff',
            },
          ],
          sessionOpts(session)
        );
        order = created;
        break;
      } catch (err) {
        if (err?.code === 11000 && err?.keyPattern?.orderNumber && attempt < 4) continue;
        throw err;
      }
    }

    let bill = null;
    for (let attempt = 0; attempt < 5; attempt += 1) {
      try {
        const [createdBill] = await RestaurantBill.create(
          [
            {
              tenantId,
              propertyId,
              billNumber: generateNumber('RB'),
              orderId: order._id,
              orderNumber: order.orderNumber,
              section,
              tableNumber: table.tableNumber,
              guestName: guestDisplay,
              items: pricing.items.map((item) => ({
                name: item.name,
                servingName: item.servingName,
                addons: (item.addons || []).map((a) =>
                  a.additionalPrice > 0 ? `${a.name} (+INR ${a.additionalPrice})` : a.name
                ),
                quantity: item.quantity,
                unitPrice: item.unitPrice,
                addonsTotalPerUnit: item.addonsTotalPerUnit,
                lineSubtotal: item.lineSubtotal,
              })),
              subtotal: pricing.subtotal,
              taxRate: pricing.taxRate,
              taxAmount: pricing.taxAmount,
              totalAmount: pricing.totalAmount,
              paymentStatus: DINING_PAYMENT_STATUS.UNPAID,
              createdBy: callerUser._id,
            },
          ],
          sessionOpts(session)
        );
        bill = createdBill;
        break;
      } catch (err) {
        if (err?.code === 11000 && err?.keyPattern?.billNumber && attempt < 4) continue;
        throw err;
      }
    }

    order.billId = bill._id;
    await order.save(sessionOpts(session));

    await recordAuditLog(
      {
        tenantId,
        propertyId,
        userId: callerUser._id,
        action: 'RESTAURANT_ORDER_CREATED',
        entityType: 'DiningOrder',
        entityId: order._id,
        metadata: {
          orderNumber: order.orderNumber,
          billNumber: bill.billNumber,
          section,
          tableNumber: table.tableNumber,
          totalAmount: order.totalAmount,
        },
      },
      session
    );

    emitToProperty(
      { tenantId, propertyId },
      'dining-order:updated',
      { order: order.toJSON(), bill: bill.toJSON() }
    );

    return { order: order.toJSON(), bill: bill.toJSON() };
  });
}

export async function listDiningOrders({ tenantId, callerUser, callerRole, membership, query = {} }) {
  const { page, limit, skip } = parsePagination(query);
  const isCustomer = callerUser.accountType === ACCOUNT_TYPES.CUSTOMER;
  const filter = {};

  if (isCustomer) {
    filter.customerUserId = callerUser._id;
    filter.orderType = DINING_ORDER_TYPES.ROOM_SERVICE;
  } else {
    filter.tenantId = tenantId;
    const branchFilter = await getAccessibleBranchFilter({
      tenantId,
      callerUser,
      callerRole,
      membership,
      requestedPropertyId: query.propertyId || null,
    });
    if (branchFilter !== null) filter.propertyId = branchFilter;
    if (query.orderType) {
      filter.orderType = String(query.orderType).toUpperCase();
    }
  }

  if (query.section) filter.section = String(query.section).toUpperCase();
  if (query.status) filter.status = String(query.status).toUpperCase();
  if (query.date && /^\d{4}-\d{2}-\d{2}$/.test(query.date)) {
    const start = new Date(`${query.date}T00:00:00.000Z`);
    const end = new Date(`${query.date}T23:59:59.999Z`);
    filter.createdAt = { $gte: start, $lte: end };
  }
  if (query.search) {
    const q = String(query.search).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = { $regex: q, $options: 'i' };
    filter.$or = [
      { orderNumber: regex },
      { guestName: regex },
      { roomNumber: regex },
      { tableNumber: regex },
    ];
  }

  const [orders, total] = await Promise.all([
    DiningOrder.find(filter)
      .populate({ path: 'bookingId', select: 'bookingNumber checkIn checkOut bookingStatus' })
      .populate({ path: 'reservationId', select: 'reservationNumber' })
      .populate({ path: 'billId', select: 'billNumber paymentStatus paymentMethod paidAt totalAmount' })
      .populate({ path: 'folioChargeId', select: 'amount baseAmount taxAmount description createdAt' })
      .populate({ path: 'propertyId', select: 'name hotelName city state address phone GSTIN' })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    DiningOrder.countDocuments(filter),
  ]);

  return {
    orders,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
  };
}

export async function updateDiningOrderStatus({
  orderId,
  tenantId = null,
  nextStatus,
  note = '',
  callerUser,
  callerRole = null,
  membership = null,
}) {
  if (!isValidObjectId(orderId)) throw new ApiError(400, 'Invalid dining order ID.');

  const normalizedNext = String(nextStatus || '').trim().toUpperCase();
  if (!Object.values(DINING_ORDER_STATUS).includes(normalizedNext)) {
    throw new ApiError(400, `Unsupported order status '${nextStatus}'.`);
  }

  return withTransaction(async (session) => {
    const isCustomer = callerUser.accountType === ACCOUNT_TYPES.CUSTOMER;
    const query = isCustomer
      ? { _id: orderId, customerUserId: callerUser._id, orderType: DINING_ORDER_TYPES.ROOM_SERVICE }
      : { _id: orderId, tenantId };
    const order = await DiningOrder.findOne(query).session(session);
    if (!order) throw new ApiError(404, 'Order not found.');

    if (isCustomer && normalizedNext !== DINING_ORDER_STATUS.CANCELLED) {
      throw new ApiError(403, 'Only authorized hotel staff can progress order preparation status.');
    }
    if (isCustomer && order.status !== DINING_ORDER_STATUS.PENDING) {
      throw new ApiError(400, 'Room Service orders can only be cancelled while still Pending.');
    }

    if (!isCustomer) {
      await assertPropertyAccess({
        propertyId: order.propertyId,
        tenantId: order.tenantId,
        callerUser,
        callerRole,
        membership,
      });
    }

    if (order.status === normalizedNext) {
      return { order: order.toJSON() };
    }

    const transitions =
      order.orderType === DINING_ORDER_TYPES.ROOM_SERVICE
        ? ROOM_SERVICE_TRANSITIONS
        : RESTAURANT_TRANSITIONS;
    const allowed = transitions[order.status] || new Set();
    if (!allowed.has(normalizedNext)) {
      throw new ApiError(
        400,
        `Invalid ${order.orderType.toLowerCase()} status transition from '${order.status}' to '${normalizedNext}'.`
      );
    }

    order.status = normalizedNext;
    order.statusHistory.push({
      status: normalizedNext,
      changedBy: callerUser._id,
      changedByName: callerUser.name || 'User',
      changedAt: new Date(),
      note: String(note || '').trim(),
    });

    // Reverse folio charge non-destructively (FolioCharge ledger blocks deletes)
    if (normalizedNext === DINING_ORDER_STATUS.CANCELLED && order.folioPosted && order.bookingId) {
      const chargeFilter = {
        $or: [
          ...(order.folioChargeId ? [{ _id: order.folioChargeId }] : []),
          { referenceId: order._id, chargeType: FOLIO_CHARGE_TYPES.DINING },
        ],
      };
      const existingCharge = await FolioCharge.findOne(chargeFilter).session(session);
      if (existingCharge) {
        existingCharge.baseAmount = 0;
        existingCharge.taxAmount = 0;
        existingCharge.amount = 0;
        if (!String(existingCharge.description || '').startsWith('[REVERSED]')) {
          existingCharge.description = `[REVERSED] ${existingCharge.description}`;
        }
        await existingCharge.save(sessionOpts(session));
      }
      order.folioPosted = false;
      order.folioChargeId = null;
      order.paymentStatus = DINING_PAYMENT_STATUS.REFUNDED;
      await ensureAndRecalculateFolio(order.bookingId, session);
    }

    if (
      order.orderType === DINING_ORDER_TYPES.ROOM_SERVICE &&
      order.bookingId &&
      (normalizedNext === DINING_ORDER_STATUS.DELIVERED ||
        normalizedNext === DINING_ORDER_STATUS.COMPLETED)
    ) {
      if (!order.folioPosted) {
        await postDiningOrderToFolioIdempotent({
          order,
          bookingId: order.bookingId,
          descriptionPrefix: 'Room Service',
          session,
        });
      } else {
        await ensureAndRecalculateFolio(order.bookingId, session);
      }
    }

    await order.save(sessionOpts(session));

    if (order.orderType === DINING_ORDER_TYPES.RESTAURANT && normalizedNext === DINING_ORDER_STATUS.CANCELLED && order.billId) {
      await RestaurantBill.updateOne(
        { _id: order.billId },
        { $set: { paymentStatus: DINING_PAYMENT_STATUS.REFUNDED, notes: String(note || 'Order cancelled').trim() } },
        sessionOpts(session)
      );
    }

    await recordAuditLog(
      {
        tenantId: order.tenantId,
        propertyId: order.propertyId,
        userId: callerUser._id,
        action: 'DINING_ORDER_STATUS_UPDATED',
        entityType: 'DiningOrder',
        entityId: order._id,
        metadata: {
          orderNumber: order.orderNumber,
          orderType: order.orderType,
          status: normalizedNext,
          note: String(note || '').trim(),
        },
      },
      session
    );

    const serialized = order.toJSON();
    if (order.customerUserId) {
      await notifyCustomerAndBroadcast({
        tenantId: order.tenantId,
        propertyId: order.propertyId,
        userId: order.customerUserId,
        guestId: order.guestId,
        eventType: 'ROOM_SERVICE_ORDER_UPDATED',
        title: `Room Service #${order.orderNumber} — ${normalizedNext.replaceAll('_', ' ')}`,
        message: `Your Room Service order for Room ${order.roomNumber} is now ${normalizedNext.replaceAll('_', ' ')}.`,
        entityType: 'DiningOrder',
        entityId: order._id,
        idempotencyKey: `customer:dining-order:${order._id}:${normalizedNext}`,
        socketEvent: 'dining-order:updated',
        socketPayload: { order: serialized },
        session,
      });
    } else {
      emitToProperty(
        { tenantId: order.tenantId, propertyId: order.propertyId },
        'dining-order:updated',
        { order: serialized }
      );
    }

    if (
      order.bookingId &&
      (normalizedNext === DINING_ORDER_STATUS.CANCELLED ||
        normalizedNext === DINING_ORDER_STATUS.DELIVERED ||
        normalizedNext === DINING_ORDER_STATUS.COMPLETED)
    ) {
      emitToProperty(
        { tenantId: order.tenantId, propertyId: order.propertyId },
        'folio:updated',
        { bookingId: order.bookingId }
      );
      emitToProperty(
        { tenantId: order.tenantId, propertyId: order.propertyId },
        'booking:updated',
        { bookingId: order.bookingId }
      );
      if (order.customerUserId) {
        emitToUser(order.customerUserId, 'booking:updated', { bookingId: order.bookingId });
      }
    }

    return { order: serialized };
  });
}

export async function getRestaurantBill({ billId, tenantId, callerUser, callerRole, membership }) {
  if (!isValidObjectId(billId)) throw new ApiError(400, 'Invalid bill ID.');
  const bill = await RestaurantBill.findOne({ _id: billId, tenantId })
    .populate({ path: 'propertyId', select: 'name hotelName address city phone email GSTIN' })
    .populate({ path: 'bookingId', select: 'bookingNumber' })
    .lean();
  if (!bill) throw new ApiError(404, 'Restaurant bill not found.');

  await assertPropertyAccess({
    propertyId: bill.propertyId?._id || bill.propertyId,
    tenantId,
    callerUser,
    callerRole,
    membership,
  });

  return { bill };
}

export async function listRestaurantBills({ tenantId, callerUser, callerRole, membership, query = {} }) {
  const { page, limit, skip } = parsePagination(query);
  const filter = { tenantId };
  const branchFilter = await getAccessibleBranchFilter({
    tenantId,
    callerUser,
    callerRole,
    membership,
    requestedPropertyId: query.propertyId || null,
  });
  if (branchFilter !== null) filter.propertyId = branchFilter;
  if (query.section) filter.section = String(query.section).toUpperCase();
  if (query.paymentStatus) filter.paymentStatus = String(query.paymentStatus).toUpperCase();

  const [bills, total] = await Promise.all([
    RestaurantBill.find(filter)
      .populate({ path: 'propertyId', select: 'name hotelName address city phone GSTIN' })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    RestaurantBill.countDocuments(filter),
  ]);

  return {
    bills,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
  };
}

/**
 * Records payment on a RestaurantBill (CASH/UPI/Card) OR settles it to a verified
 * active in-house guest folio (ROOM_CHARGE) without double posting.
 */
export async function payRestaurantBill({
  billId,
  tenantId,
  payload,
  callerUser,
  callerRole,
  membership,
}) {
  if (!isValidObjectId(billId)) throw new ApiError(400, 'Invalid bill ID.');
  const method = String(payload.method || '').trim().toUpperCase();
  if (!RESTAURANT_BILL_METHODS.includes(method)) {
    throw new ApiError(400, 'Select a valid restaurant settlement method.');
  }

  return withTransaction(async (session) => {
    const bill = await RestaurantBill.findOne({ _id: billId, tenantId }).session(session);
    if (!bill) throw new ApiError(404, 'Restaurant bill not found.');

    await assertPropertyAccess({
      propertyId: bill.propertyId,
      tenantId,
      callerUser,
      callerRole,
      membership,
    });

    if (
      [DINING_PAYMENT_STATUS.PAID, DINING_PAYMENT_STATUS.CHARGED_TO_ROOM].includes(
        bill.paymentStatus
      )
    ) {
      throw new ApiError(400, `Bill '${bill.billNumber}' is already settled (${bill.paymentStatus}).`);
    }

    const order = await DiningOrder.findById(bill.orderId).session(session);
    if (!order || order.status === DINING_ORDER_STATUS.CANCELLED) {
      throw new ApiError(400, 'Cannot settle a cancelled order bill.');
    }

    const submittedGuestName = String(payload.guestName || '').trim();
    if (submittedGuestName) {
      bill.guestName = submittedGuestName;
      order.guestName = submittedGuestName;
    }

    if (method === 'ROOM_CHARGE') {
      if (!isValidObjectId(payload.bookingId)) {
        throw new ApiError(400, 'Select an active checked-in room booking to charge this restaurant bill.');
      }
      const booking = await Booking.findOne({
        _id: payload.bookingId,
        tenantId,
        propertyId: bill.propertyId,
        bookingStatus: BOOKING_STATUS.CHECKED_IN,
      }).session(session);
      if (!booking) {
        throw new ApiError(404, 'Active checked-in booking not found in this property branch.');
      }
      if (!bill.guestName && booking.guestId) {
        const linkedGuest = await Guest.findById(booking.guestId).select('name').session(session).lean();
        if (linkedGuest?.name) {
          bill.guestName = linkedGuest.name;
          order.guestName = linkedGuest.name;
        }
      }

      const folioChargeId = await postDiningOrderToFolioIdempotent({
        order,
        bookingId: booking._id,
        descriptionPrefix: `Restaurant Bill ${bill.billNumber} (Table ${bill.tableNumber})`,
        session,
      });

      bill.bookingId = booking._id;
      bill.paymentMethod = 'ROOM_CHARGE';
      bill.paymentStatus = DINING_PAYMENT_STATUS.CHARGED_TO_ROOM;
      bill.folioPosted = true;
      bill.folioChargeId = folioChargeId;
      bill.paidAmount = bill.totalAmount;
      bill.paidAt = new Date();
      bill.collectedBy = callerUser._id;
      bill.notes = String(payload.notes || '').trim();
      await bill.save(sessionOpts(session));

      order.bookingId = booking._id;
      order.paymentStatus = DINING_PAYMENT_STATUS.CHARGED_TO_ROOM;
      await order.save(sessionOpts(session));

      emitToProperty({ tenantId, propertyId: bill.propertyId }, 'folio:updated', { bookingId: booking._id });
      if (booking.customerUserId) {
        emitToUser(booking.customerUserId, 'booking:updated', { bookingId: booking._id });
      }
    } else {
      bill.paymentMethod = method;
      bill.paymentStatus = DINING_PAYMENT_STATUS.PAID;
      bill.paidAmount = bill.totalAmount;
      bill.paidAt = new Date();
      bill.collectedBy = callerUser._id;
      bill.notes = String(payload.notes || '').trim();
      await bill.save(sessionOpts(session));

      order.paymentStatus = DINING_PAYMENT_STATUS.PAID;
      await order.save(sessionOpts(session));
    }

    await recordAuditLog(
      {
        tenantId,
        propertyId: bill.propertyId,
        userId: callerUser._id,
        action: 'RESTAURANT_BILL_SETTLED',
        entityType: 'RestaurantBill',
        entityId: bill._id,
        metadata: {
          billNumber: bill.billNumber,
          orderNumber: bill.orderNumber,
          method,
          guestName: bill.guestName || '',
          totalAmount: bill.totalAmount,
          bookingId: bill.bookingId || null,
        },
      },
      session
    );

    emitToProperty(
      { tenantId, propertyId: bill.propertyId },
      'dining-order:updated',
      { order: order.toJSON(), bill: bill.toJSON() }
    );

    return { bill: bill.toJSON(), order: order.toJSON() };
  });
}
