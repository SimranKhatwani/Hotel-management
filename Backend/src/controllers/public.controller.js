import { sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import * as publicService from '../services/public.service.js';
import * as bookingService from '../services/booking.service.js';
import * as menuService from '../services/menu.service.js';
import * as tableReservationService from '../services/tableReservation.service.js';
import { BOOKING_SOURCES } from '../utils/constants.js';

export const getHotels = asyncHandler(async (req, res) => {
  const result = await publicService.listPublicHotels(req.query);
  return sendSuccess(res, { statusCode: 200, message: 'Hotels fetched successfully', data: result });
});

export const getHotelBySlug = asyncHandler(async (req, res) => {
  const result = await publicService.getPublicHotelBySlug(req.params.slug);
  return sendSuccess(res, { statusCode: 200, message: 'Hotel details fetched successfully', data: result });
});

export const getHotelRoomCategories = asyncHandler(async (req, res) => {
  const result = await publicService.getPublicRoomCategories(req.params.propertyId);
  return sendSuccess(res, { statusCode: 200, message: 'Room categories fetched successfully', data: result });
});

export const getHotelAvailability = asyncHandler(async (req, res) => {
  const result = await publicService.getPublicAvailability({
    propertyId: req.params.propertyId,
    query: req.query,
  });
  return sendSuccess(res, { statusCode: 200, message: 'Room availability fetched successfully', data: result });
});

export const getHotelServices = asyncHandler(async (req, res) => {
  const result = await publicService.getPublicServices(req.params.propertyId);
  return sendSuccess(res, { statusCode: 200, message: 'Hotel services fetched successfully', data: result });
});

export const getHotelCoupons = asyncHandler(async (req, res) => {
  const result = await publicService.getPublicCoupons(req.params.propertyId);
  return sendSuccess(res, { statusCode: 200, message: 'Available coupons fetched successfully', data: result });
});

export const validateHotelCoupon = asyncHandler(async (req, res) => {
  const result = await publicService.validatePublicCoupon({
    propertyId: req.params.propertyId,
    payload: req.body,
    callerUser: req.user || null,
  });
  return sendSuccess(res, { statusCode: 200, message: 'Coupon validated successfully', data: result });
});

export const createHotelBooking = asyncHandler(async (req, res) => {
  const result = await bookingService.createBooking({
    propertyId: req.params.propertyId,
    payload: {
      ...req.body,
      propertyId: req.params.propertyId,
    },
    callerUser: req.user || null,
    sourceOverride: BOOKING_SOURCES.WEBSITE,
  });

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Guest reservation created successfully',
    data: result,
  });
});

export const createTableReservation = asyncHandler(async (req, res) => {
  const result = await tableReservationService.createTableReservation({
    propertyId: req.params.propertyId,
    payload: req.body,
    callerUser: req.user || null,
  });

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Table reservation request submitted successfully',
    data: result,
  });
});

export const getHotelMenus = asyncHandler(async (req, res) => {
  const result = await menuService.listPublicMenus({
    propertyId: req.params.propertyId,
    section: req.query.section || null,
    roomServiceOnly: req.query.roomServiceOnly === 'true',
  });
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Published hotel menus fetched successfully',
    data: result,
  });
});
