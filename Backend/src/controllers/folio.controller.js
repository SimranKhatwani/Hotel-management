import { sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import * as folioService from '../services/folio.service.js';

export const getFolios = asyncHandler(async (req, res) => {
  const result = await folioService.listFolios({
    tenantId: req.tenant._id,
    callerUser: req.user,
    callerRole: req.role,
    membership: req.membership,
    query: req.query,
  });
  return sendSuccess(res, { statusCode: 200, message: 'Folios fetched successfully', data: result });
});

export const getFolio = asyncHandler(async (req, res) => {
  const result = await folioService.getFolioById({
    folioId: req.params.id,
    tenantId: req.tenant._id,
    callerUser: req.user,
    callerRole: req.role,
    membership: req.membership,
  });
  return sendSuccess(res, { statusCode: 200, message: 'Folio fetched successfully', data: result });
});

export const addCharge = asyncHandler(async (req, res) => {
  const result = await folioService.addChargeToFolio({
    folioId: req.params.id,
    tenantId: req.tenant._id,
    payload: req.body,
    callerUser: req.user,
    callerRole: req.role,
    membership: req.membership,
  });
  return sendSuccess(res, { statusCode: 201, message: 'Charge added to folio successfully', data: result });
});

export const getFolioByBooking = asyncHandler(async (req, res) => {
  const result = await folioService.getFolioByBooking({
    bookingId: req.params.bookingId,
    tenantId: req.tenant?._id || null,
    callerUser: req.user,
    callerRole: req.role,
    membership: req.membership,
  });
  return sendSuccess(res, { statusCode: 200, message: 'Booking folio fetched successfully', data: result });
});
