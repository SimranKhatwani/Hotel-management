import { Coupon, HotelService, Property, RoomCategory, Tenant } from '../models/index.js';
import { ApiError } from '../utils/apiError.js';
import { ENTITY_STATUS } from '../utils/constants.js';
import { isValidObjectId, parsePagination } from '../utils/rbacHelpers.js';
import { checkAvailability } from './availability.service.js';
import { validateAndCalculateCoupon } from './coupon.service.js';

const PUBLIC_HOTEL_PROJECTION =
  'name hotelName slug description city state country pincode gstRate checkInTime checkOutTime amenities policies images status isPublished';

async function getActivePublishedPropertyOrThrow(propertyId) {
  if (!isValidObjectId(propertyId)) {
    throw new ApiError(400, 'Invalid propertyId format.');
  }

  const property = await Property.findOne({
    _id: propertyId,
    status: ENTITY_STATUS.ACTIVE,
    isPublished: true,
  })
    .select(`${PUBLIC_HOTEL_PROJECTION} tenantId`)
    .lean();

  if (!property) {
    throw new ApiError(404, 'Published hotel branch not found.');
  }

  const tenant = await Tenant.findOne({ _id: property.tenantId, status: ENTITY_STATUS.ACTIVE }).lean();
  if (!tenant) {
    throw new ApiError(404, 'Hotel is currently unavailable.');
  }

  const { tenantId: _omittedTenantId, ...publicProperty } = property;
  return publicProperty;
}

export async function listPublicHotels(query) {
  const { page, limit, skip } = parsePagination(query);
  const activeTenants = await Tenant.find({ status: ENTITY_STATUS.ACTIVE }).select('_id').lean();
  const activeTenantIds = activeTenants.map((t) => t._id);

  const filter = {
    tenantId: { $in: activeTenantIds },
    status: ENTITY_STATUS.ACTIVE,
    isPublished: true,
  };

  if (query.city) {
    filter.city = new RegExp(query.city.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
  }
  if (query.search) {
    const regex = new RegExp(query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ hotelName: regex }, { name: regex }, { city: regex }];
  }

  const [hotels, total] = await Promise.all([
    Property.find(filter).select(PUBLIC_HOTEL_PROJECTION).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    Property.countDocuments(filter),
  ]);

  return {
    hotels,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
  };
}

export async function getPublicHotelBySlug(slug) {
  const hotel = await Property.findOne({
    slug: slug.trim().toLowerCase(),
    status: ENTITY_STATUS.ACTIVE,
    isPublished: true,
  })
    .select(`${PUBLIC_HOTEL_PROJECTION} tenantId`)
    .lean();

  if (!hotel) throw new ApiError(404, 'Hotel not found.');

  const tenant = await Tenant.findOne({ _id: hotel.tenantId, status: ENTITY_STATUS.ACTIVE }).lean();
  if (!tenant) throw new ApiError(404, 'Hotel is currently unavailable.');

  const { tenantId: _omittedTenantId, ...publicHotel } = hotel;
  return { hotel: publicHotel };
}

export async function getPublicRoomCategories(propertyId) {
  await getActivePublishedPropertyOrThrow(propertyId);
  const categories = await RoomCategory.find({
    propertyId,
    status: ENTITY_STATUS.ACTIVE,
  })
    .select('name description basePrice breakfastPrice maxOccupancy bedConfiguration amenities images')
    .sort({ basePrice: 1 })
    .lean();

  return {
    categories: categories.map((c) => ({ ...c, breakfastPrice: c.breakfastPrice ?? 600 })),
  };
}

export async function getPublicAvailability({ propertyId, query }) {
  await getActivePublishedPropertyOrThrow(propertyId);
  if (!query.checkIn || !query.checkOut) {
    throw new ApiError(400, 'checkIn and checkOut query parameters are required.');
  }

  return checkAvailability({
    propertyId,
    checkIn: query.checkIn,
    checkOut: query.checkOut,
    categoryId: query.categoryId || null,
    adults: Number(query.adults || 1),
    numberOfRooms: Number(query.numberOfRooms || 1),
  });
}

export async function getPublicServices(propertyId) {
  await getActivePublishedPropertyOrThrow(propertyId);
  const services = await HotelService.find({
    propertyId,
    status: ENTITY_STATUS.ACTIVE,
  })
    .select('name description price chargeType')
    .sort({ name: 1 })
    .lean();

  return { services };
}

async function getPublishedPropertyTenantOrThrow(propertyId) {
  if (!isValidObjectId(propertyId)) {
    throw new ApiError(400, 'Invalid propertyId format.');
  }
  const property = await Property.findOne({
    _id: propertyId,
    status: ENTITY_STATUS.ACTIVE,
    isPublished: true,
  })
    .select('_id tenantId')
    .lean();
  if (!property) {
    throw new ApiError(404, 'Published hotel branch not found.');
  }
  const tenant = await Tenant.findOne({ _id: property.tenantId, status: ENTITY_STATUS.ACTIVE })
    .select('_id')
    .lean();
  if (!tenant) {
    throw new ApiError(404, 'Hotel is currently unavailable.');
  }
  return { propertyId: property._id, tenantId: tenant._id };
}

export async function getPublicCoupons(propertyId) {
  const { tenantId } = await getPublishedPropertyTenantOrThrow(propertyId);
  const now = new Date();
  const coupons = await Coupon.find({
    tenantId,
    status: ENTITY_STATUS.ACTIVE,
    validFrom: { $lte: now },
    validUntil: { $gte: now },
    $or: [
      { usageLimit: null },
      { $expr: { $lt: ['$usedCount', '$usageLimit'] } },
    ],
  })
    .select('code title discountType discountValue minimumBookingAmount maximumDiscount validFrom validUntil conditionType perUserLimit usageLimit usedCount applicableCategories')
    .sort({ validUntil: 1, discountValue: -1 })
    .lean();

  return { coupons };
}

export async function validatePublicCoupon({ propertyId, payload, callerUser = null }) {
  const { tenantId } = await getPublishedPropertyTenantOrThrow(propertyId);
  if (!payload?.code || !String(payload.code).trim()) {
    throw new ApiError(400, 'Coupon code is required.');
  }
  return validateAndCalculateCoupon({
    tenantId,
    code: String(payload.code).trim().toUpperCase(),
    bookingAmount: Number(payload.bookingAmount || 0),
    categoryIds: Array.isArray(payload.categoryIds) ? payload.categoryIds : [],
    customerUserId: callerUser?.accountType === 'CUSTOMER' ? callerUser._id : null,
    guestEmail: payload.guestEmail || (callerUser?.accountType === 'CUSTOMER' ? callerUser.email : null),
    guestPhone: payload.guestPhone || (callerUser?.accountType === 'CUSTOMER' ? callerUser.phone : null),
  });
}
