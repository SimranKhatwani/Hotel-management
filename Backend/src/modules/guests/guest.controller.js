import { sendSuccess } from '../../utils/apiResponse.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import * as guestService from './guest.service.js';

export const createGuest = asyncHandler(async (req, res) => {
  const result = await guestService.createGuest({
    tenantId: req.tenant._id,
    propertyId: req.branch?._id || null,
    payload: req.body,
  });
  return sendSuccess(res, { statusCode: 201, message: 'Guest created successfully', data: result });
});

export const getGuests = asyncHandler(async (req, res) => {
  const result = await guestService.listGuests({ tenantId: req.tenant._id, query: req.query });
  return sendSuccess(res, { statusCode: 200, message: 'Guests fetched successfully', data: result });
});

export const getGuest = asyncHandler(async (req, res) => {
  const result = await guestService.getGuestById({ guestId: req.params.id, tenantId: req.tenant._id });
  return sendSuccess(res, { statusCode: 200, message: 'Guest fetched successfully', data: result });
});

export const updateGuest = asyncHandler(async (req, res) => {
  const result = await guestService.updateGuest({
    guestId: req.params.id,
    tenantId: req.tenant._id,
    payload: req.body,
  });
  return sendSuccess(res, { statusCode: 200, message: 'Guest updated successfully', data: result });
});

export const updateGuestStatus = asyncHandler(async (req, res) => {
  const result = await guestService.updateGuestStatus({
    guestId: req.params.id,
    tenantId: req.tenant._id,
    status: req.body.status,
  });
  return sendSuccess(res, { statusCode: 200, message: 'Guest status updated successfully', data: result });
});

export const getGuestBookings = asyncHandler(async (req, res) => {
  const result = await guestService.getGuestBookings({
    guestId: req.params.id,
    tenantId: req.tenant._id,
    query: req.query,
  });
  return sendSuccess(res, { statusCode: 200, message: 'Guest bookings fetched successfully', data: result });
});
