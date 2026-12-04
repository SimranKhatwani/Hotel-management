import { BOOKING_SOURCES } from '../../utils/constants.js';
import { sendSuccess } from '../../utils/apiResponse.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import * as bookingService from '../bookings/booking.service.js';

export const createCustomerBooking = asyncHandler(async (req, res) => {
  const requestedSource =
    req.body.source?.toUpperCase() === BOOKING_SOURCES.MOBILE_APP
      ? BOOKING_SOURCES.MOBILE_APP
      : BOOKING_SOURCES.WEBSITE;

  const result = await bookingService.createBooking({
    propertyId: req.body.propertyId,
    payload: req.body,
    callerUser: req.user,
    sourceOverride: requestedSource,
  });

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Booking created successfully',
    data: result,
  });
});

export const getCustomerBookings = asyncHandler(async (req, res) => {
  const result = await bookingService.listCustomerBookings({
    customerUserId: req.user._id,
    query: req.query,
  });

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Customer bookings fetched successfully',
    data: result,
  });
});

export const getCustomerBooking = asyncHandler(async (req, res) => {
  const result = await bookingService.getCustomerBookingById({
    bookingId: req.params.id,
    customerUserId: req.user._id,
  });

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Customer booking details fetched successfully',
    data: result,
  });
});

export const cancelCustomerBooking = asyncHandler(async (req, res) => {
  const result = await bookingService.cancelBooking({
    bookingId: req.params.id,
    reason: req.body.reason,
    callerUser: req.user,
  });

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Booking cancelled successfully',
    data: result,
  });
});
