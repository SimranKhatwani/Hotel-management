import { sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import * as frontdeskService from '../services/frontdesk.service.js';

export const getArrivals = asyncHandler(async (req, res) => {
  const result = await frontdeskService.listArrivals({
    tenantId: req.tenant._id,
    callerUser: req.user,
    callerRole: req.role,
    membership: req.membership,
    query: req.query,
  });
  return sendSuccess(res, { statusCode: 200, message: 'Arrivals fetched successfully', data: result });
});

export const getDepartures = asyncHandler(async (req, res) => {
  const result = await frontdeskService.listDepartures({
    tenantId: req.tenant._id,
    callerUser: req.user,
    callerRole: req.role,
    membership: req.membership,
    query: req.query,
  });
  return sendSuccess(res, { statusCode: 200, message: 'Departures fetched successfully', data: result });
});

export const checkIn = asyncHandler(async (req, res) => {
  const result = await frontdeskService.checkInGuest({
    bookingId: req.params.bookingId,
    tenantId: req.tenant._id,
    payload: req.body,
    callerUser: req.user,
    callerRole: req.role,
    membership: req.membership,
  });
  return sendSuccess(res, { statusCode: 200, message: 'Guest checked in successfully', data: result });
});

export const checkOut = asyncHandler(async (req, res) => {
  const result = await frontdeskService.checkOutGuest({
    bookingId: req.params.bookingId,
    tenantId: req.tenant._id,
    payload: req.body,
    callerUser: req.user,
    callerRole: req.role,
    membership: req.membership,
  });
  return sendSuccess(res, { statusCode: 200, message: 'Guest checked out successfully', data: result });
});
