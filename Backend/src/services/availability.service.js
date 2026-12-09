import {
  Booking,
  BookingRoom,
  RateRule,
  Room,
  RoomCategory,
} from '../models/index.js';
import {
  ACTIVE_BOOKING_INVENTORY_STATUSES,
  ENTITY_STATUS,
  MEAL_PLAN_SURCHARGES,
  ROOM_STATUS,
} from '../utils/constants.js';
import { normalizeStayDates } from '../utils/dateHelpers.js';
import { calculateRoomStayPricing, calculateStayPricing } from './rate.service.js';

export { normalizeStayDates };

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
    const baseCategoryPricing = calculateStayPricing({
      basePrice: category.basePrice,
      checkIn: checkInDate,
      checkOut: checkOutDate,
      activeRules: categoryRules,
    });

    const roomPricings = availableRooms.map((r) => ({
      room: r,
      pricing: calculateRoomStayPricing({
        room: r,
        category,
        checkIn: checkInDate,
        checkOut: checkOutDate,
        activeRules: categoryRules,
      }),
    }));

    const byLowestStay = [...roomPricings].sort(
      (a, b) => a.pricing.totalAmount - b.pricing.totalAmount
    );
    const lowestRoomPricing = byLowestStay[0].pricing;
    const highestRoomPricing = byLowestStay[byLowestStay.length - 1].pricing;

    const totalGuestCapacity = category.maxOccupancy * Math.min(numberOfRooms, availableRooms.length);

    results.push({
      category: {
        _id: category._id,
        name: category.name,
        description: category.description,
        basePrice: category.basePrice,
        breakfastPrice: Number(category.breakfastPrice ?? MEAL_PLAN_SURCHARGES.BREAKFAST_INCLUDED),
        maxOccupancy: category.maxOccupancy,
        bedConfiguration: category.bedConfiguration,
        amenities: category.amenities,
        images: category.images,
      },
      availableCount: availableRooms.length,
      meetsRoomCountRequest: availableRooms.length >= numberOfRooms,
      meetsOccupancyRequest: totalGuestCapacity >= adults,
      numberOfNights,
      baseCategoryAverageNightlyRate: baseCategoryPricing.averageNightlyRate,
      baseCategoryStayTotal: baseCategoryPricing.totalAmount,
      averageNightlyRate: lowestRoomPricing.averageNightlyRate,
      stayTotalPerRoom: lowestRoomPricing.totalAmount,
      minAverageNightlyRate: lowestRoomPricing.averageNightlyRate,
      maxAverageNightlyRate: highestRoomPricing.averageNightlyRate,
      minStayTotal: lowestRoomPricing.totalAmount,
      maxStayTotal: highestRoomPricing.totalAmount,
      nightlyBreakdown: lowestRoomPricing.nightlyBreakdown,
      mealPlans: [
        { id: 'ep', code: 'ROOM_ONLY', name: 'Room Only', extraPerNight: MEAL_PLAN_SURCHARGES.ROOM_ONLY },
        {
          id: 'cp',
          code: 'BREAKFAST_INCLUDED',
          name: 'Breakfast Included',
          extraPerNight: Number(category.breakfastPrice ?? MEAL_PLAN_SURCHARGES.BREAKFAST_INCLUDED),
        },
      ],
      availableRooms: roomPricings.map(({ room: r, pricing: rp }) => ({
        _id: r._id,
        roomNumber: r.roomNumber,
        floor: r.floor,
        priceOverride: r.priceOverride,
        effectiveBasePrice: rp.effectiveBasePrice,
        averageNightlyRate: rp.averageNightlyRate,
        stayTotal: rp.totalAmount,
        nightlyBreakdown: rp.nightlyBreakdown,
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
