import { BOOKING_SOURCES } from '../utils/constants.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import * as bookingService from '../services/booking.service.js';
import * as diningOrderService from '../services/diningOrder.service.js';
import * as notificationService from '../services/notification.service.js';
import * as tableReservationService from '../services/tableReservation.service.js';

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

export const getCustomerNotifications = asyncHandler(async (req, res) => {
  const result = await notificationService.listCustomerNotifications({
    customerUserId: req.user._id,
    query: req.query,
  });
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Customer notifications fetched successfully',
    data: result,
  });
});

export const markCustomerNotificationRead = asyncHandler(async (req, res) => {
  const result = await notificationService.markCustomerNotificationRead({
    notificationId: req.params.id,
    customerUserId: req.user._id,
  });
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Notification marked as read',
    data: result,
  });
});

export const markAllCustomerNotificationsRead = asyncHandler(async (req, res) => {
  const result = await notificationService.markAllCustomerNotificationsRead({
    customerUserId: req.user._id,
  });
  return sendSuccess(res, {
    statusCode: 200,
    message: 'All customer notifications marked as read',
    data: result,
  });
});

export const createCustomerTableReservation = asyncHandler(async (req, res) => {
  const result = await tableReservationService.createTableReservation({
    propertyId: req.body.propertyId,
    payload: req.body,
    callerUser: req.user,
  });
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Table reservation submitted successfully',
    data: result,
  });
});

export const getCustomerTableReservations = asyncHandler(async (req, res) => {
  const result = await tableReservationService.listCustomerTableReservations({
    customerUserId: req.user._id,
    query: req.query,
  });
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Customer table reservations fetched successfully',
    data: result,
  });
});

export const cancelCustomerTableReservation = asyncHandler(async (req, res) => {
  const result = await tableReservationService.cancelCustomerTableReservation({
    reservationId: req.params.id,
    customerUserId: req.user._id,
    reason: req.body.reason,
  });
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Table reservation cancelled successfully',
    data: result,
  });
});

export const getCustomerRoomServiceBookings = asyncHandler(async (req, res) => {
  const bookings = await diningOrderService.listCustomerEligibleBookings({
    customerUserId: req.user._id,
  });
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Eligible stays fetched successfully',
    data: { bookings },
  });
});

export const getCustomerRoomServiceOrders = asyncHandler(async (req, res) => {
  const result = await diningOrderService.listDiningOrders({
    callerUser: req.user,
    query: req.query,
  });
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Room service orders fetched successfully',
    data: result,
  });
});

export const createCustomerRoomServiceOrder = asyncHandler(async (req, res) => {
  const result = await diningOrderService.createRoomServiceOrder({
    callerUser: req.user,
    payload: req.body,
  });
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Room service order placed successfully',
    data: result,
  });
});

export const cancelCustomerRoomServiceOrder = asyncHandler(async (req, res) => {
  const result = await diningOrderService.updateDiningOrderStatus({
    orderId: req.params.id,
    nextStatus: 'CANCELLED',
    note: req.body.reason || 'Cancelled by guest',
    callerUser: req.user,
  });
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Room service order cancelled successfully',
    data: result,
  });
});
