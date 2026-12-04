import { sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import * as availabilityService from '../services/availability.service.js';
import * as bookingService from '../services/booking.service.js';

export const checkAvailability = asyncHandler(async (req, res) => {
  const result = await availabilityService.checkAvailability({
    propertyId: req.branch._id,
    checkIn: req.query.checkIn,
    checkOut: req.query.checkOut,
    categoryId: req.query.categoryId || null,
    adults: Number(req.query.adults || 1),
    numberOfRooms: Number(req.query.numberOfRooms || 1),
  });
  return sendSuccess(res, { statusCode: 200, message: 'Availability checked successfully', data: result });
});

export const createBooking = asyncHandler(async (req, res) => {
  const result = await bookingService.createBooking({
    tenantId: req.tenant._id,
    propertyId: req.branch._id,
    payload: req.body,
    callerUser: req.user,
  });
  return sendSuccess(res, { statusCode: 201, message: 'Booking created successfully', data: result });
});

export const getBookings = asyncHandler(async (req, res) => {
  const result = await bookingService.listBookings({
    tenantId: req.tenant._id,
    callerUser: req.user,
    callerRole: req.role,
    membership: req.membership,
    query: req.query,
  });
  return sendSuccess(res, { statusCode: 200, message: 'Bookings fetched successfully', data: result });
});

export const getBooking = asyncHandler(async (req, res) => {
  const result = await bookingService.getBookingById({
    bookingId: req.params.id,
    tenantId: req.tenant._id,
    callerUser: req.user,
    callerRole: req.role,
    membership: req.membership,
  });
  return sendSuccess(res, { statusCode: 200, message: 'Booking fetched successfully', data: result });
});

export const updateBooking = asyncHandler(async (req, res) => {
  const result = await bookingService.updateBooking({
    bookingId: req.params.id,
    tenantId: req.tenant._id,
    payload: req.body,
    callerUser: req.user,
    callerRole: req.role,
    membership: req.membership,
  });
  return sendSuccess(res, { statusCode: 200, message: 'Booking updated successfully', data: result });
});

export const updateBookingStatus = asyncHandler(async (req, res) => {
  const result = await bookingService.updateBookingStatus({
    bookingId: req.params.id,
    tenantId: req.tenant._id,
    status: req.body.status,
    callerUser: req.user,
    callerRole: req.role,
    membership: req.membership,
  });
  return sendSuccess(res, { statusCode: 200, message: 'Booking status updated successfully', data: result });
});

export const cancelBooking = asyncHandler(async (req, res) => {
  const result = await bookingService.cancelBooking({
    bookingId: req.params.id,
    tenantId: req.tenant._id,
    reason: req.body.reason,
    callerUser: req.user,
    callerRole: req.role,
    membership: req.membership,
  });
  return sendSuccess(res, { statusCode: 200, message: 'Booking cancelled successfully', data: result });
});

export const getBookingRooms = asyncHandler(async (req, res) => {
  const result = await bookingService.getBookingRooms({
    bookingId: req.params.id,
    tenantId: req.tenant._id,
    callerUser: req.user,
    callerRole: req.role,
    membership: req.membership,
  });
  return sendSuccess(res, { statusCode: 200, message: 'Booking rooms fetched successfully', data: result });
});

export const getBookingsCalendar = asyncHandler(async (req, res) => {
  const result = await bookingService.getBookingsCalendar({
    tenantId: req.tenant._id,
    callerUser: req.user,
    callerRole: req.role,
    membership: req.membership,
    query: req.query,
  });
  return sendSuccess(res, { statusCode: 200, message: 'Bookings calendar fetched successfully', data: result });
});
