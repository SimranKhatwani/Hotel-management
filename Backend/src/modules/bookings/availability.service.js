import {
  Booking,
  BookingRoom,
  RateRule,
  Room,
  RoomCategory,
} from '../../models/index.js';
import { ApiError } from '../../utils/apiError.js';
import {
  ACTIVE_BOOKING_INVENTORY_STATUSES,
  ENTITY_STATUS,
  ROOM_STATUS,
} from '../../utils/constants.js';
import { calculateStayPricing } from '../rates/rate.service.js';

export function normalizeStayDates(checkInInput, checkOutInput) {
  const rawIn = new Date(checkInInput);
  const rawOut = new Date(checkOutInput);

  if (Number.isNaN(rawIn.getTime()) || Number.isNaN(rawOut.getTime())) {
    throw new ApiError(400, 'Invalid checkIn or checkOut date.');
  }

  const checkInDate = new Date(Date.UTC(rawIn.getUTCFullYear(), rawIn.getUTCMonth(), rawIn.getUTCDate()));
  const checkOutDate = new Date(Date.UTC(rawOut.getUTCFullYear(), rawOut.getUTCMonth(), rawOut.getUTCDate()));

  if (checkOutDate <= checkInDate) {
    throw new ApiError(400, 'checkOut date must be strictly after checkIn date.');
  }

  const numberOfNights = Math.round((checkOutDate - checkInDate) / (1000 * 60 * 60 * 24));
  return { checkInDate, checkOutDate, numberOfNights };
}

/**
 * Computes all room IDs in a property that are unavailable for [checkInDate, checkOutDate)
 * based on active booking date overlaps: existing.checkIn < requested.checkOut && existing.checkOut > requested.checkIn.
 */
export async function getUnavailableRoomIds({
  propertyId,
  checkInDate,
  checkOutDate,
  excludeBookingId = null,
  session = null,
}) {
  const bookingQuery = {
    propertyId,
    bookingStatus: { $in: ACTIVE_BOOKING_INVENTORY_STATUSES },
    checkIn: { $lt: checkOutDate },
    checkOut: { $gt: checkInDate },
  };
  if (excludeBookingId) {
    bookingQuery._id = { $ne: excludeBookingId };
  }

  const overlappingBookings = await Booking.find(bookingQuery)
    .select('_id')
    .session(session)
    .lean();

  if (overlappingBookings.length === 0) {
    return new Set();
  }

  const bookingIds = overlappingBookings.map((b) => b._id);
  const bookedRooms = await BookingRoom.find({ bookingId: { $in: bookingIds } })
    .select('roomId')
    .session(session)
    .lean();

  return new Set(bookedRooms.map((br) => br.roomId.toString()));
}

/**
 * Returns available room categories, available room counts, and server-calculated pricing
 * for a given property and date range.
 */
export async function checkAvailability({
  propertyId,
  checkIn,
  checkOut,
  categoryId = null,
  adults = 1,
  numberOfRooms = 1,
}) {
  const { checkInDate, checkOutDate, numberOfNights } = normalizeStayDates(checkIn, checkOut);

  const categoryFilter = { propertyId, status: ENTITY_STATUS.ACTIVE };
  if (categoryId) {
    categoryFilter._id = categoryId;
  }

  const [categories, candidateRooms, unavailableIds, activeRules] = await Promise.all([
    RoomCategory.find(categoryFilter).sort({ basePrice: 1 }).lean(),
    Room.find({
      propertyId,
      isDeleted: false,
      status: { $nin: [ROOM_STATUS.MAINTENANCE, ROOM_STATUS.BLOCKED] },
      ...(categoryId ? { categoryId } : {}),
    })
      .sort({ roomNumber: 1 })
      .lean(),
    getUnavailableRoomIds({ propertyId, checkInDate, checkOutDate }),
    RateRule.find({
      propertyId,
      status: ENTITY_STATUS.ACTIVE,
      startDate: { $lte: checkOutDate },
      endDate: { $gte: checkInDate },
    }).lean(),
  ]);

  const rulesByCategory = new Map();
  for (const rule of activeRules) {
    const key = rule.categoryId.toString();
    if (!rulesByCategory.has(key)) rulesByCategory.set(key, []);
    rulesByCategory.get(key).push(rule);
  }

  const roomsByCategory = new Map();
  for (const room of candidateRooms) {
    if (unavailableIds.has(room._id.toString())) continue;
    const key = room.categoryId.toString();
    if (!roomsByCategory.has(key)) roomsByCategory.set(key, []);
    roomsByCategory.get(key).push(room);
  }

  const results = [];
  for (const category of categories) {
    const availableRooms = roomsByCategory.get(category._id.toString()) || [];
    if (availableRooms.length === 0) continue;

    const categoryRules = rulesByCategory.get(category._id.toString()) || [];
    const pricing = calculateStayPricing({
      basePrice: category.basePrice,
      checkIn: checkInDate,
      checkOut: checkOutDate,
      activeRules: categoryRules,
    });

    const totalGuestCapacity = category.maxOccupancy * Math.min(numberOfRooms, availableRooms.length);

    results.push({
      category: {
        _id: category._id,
        name: category.name,
        description: category.description,
        basePrice: category.basePrice,
        maxOccupancy: category.maxOccupancy,
        bedConfiguration: category.bedConfiguration,
        amenities: category.amenities,
        images: category.images,
      },
      availableCount: availableRooms.length,
      meetsRoomCountRequest: availableRooms.length >= numberOfRooms,
      meetsOccupancyRequest: totalGuestCapacity >= adults,
      numberOfNights,
      averageNightlyRate: pricing.averageNightlyRate,
      stayTotalPerRoom: pricing.totalAmount,
      nightlyBreakdown: pricing.nightlyBreakdown,
      availableRooms: availableRooms.map((r) => ({
        _id: r._id,
        roomNumber: r.roomNumber,
        floor: r.floor,
        priceOverride: r.priceOverride,
      })),
    });
  }

  return {
    propertyId,
    checkIn: checkInDate,
    checkOut: checkOutDate,
    numberOfNights,
    categories: results,
  };
}
