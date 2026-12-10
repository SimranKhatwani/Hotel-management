import { sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import * as hotelService from '../services/service.service.js';
import * as tableReservationService from '../services/tableReservation.service.js';

export const createService = asyncHandler(async (req, res) => {
  const result = await hotelService.createHotelService({
    tenantId: req.tenant._id,
    propertyId: req.branch._id,
    payload: req.body,
  });
  return sendSuccess(res, { statusCode: 201, message: 'Hotel service created successfully', data: result });
});

export const getServices = asyncHandler(async (req, res) => {
  const result = await hotelService.listHotelServices({
    tenantId: req.tenant._id,
    callerUser: req.user,
    callerRole: req.role,
    membership: req.membership,
    query: req.query,
  });
  return sendSuccess(res, { statusCode: 200, message: 'Hotel services fetched successfully', data: result });
});

export const updateService = asyncHandler(async (req, res) => {
  const result = await hotelService.updateHotelService({
    serviceId: req.params.id,
    tenantId: req.tenant._id,
    payload: req.body,
    callerUser: req.user,
    callerRole: req.role,
    membership: req.membership,
  });
  return sendSuccess(res, { statusCode: 200, message: 'Hotel service updated successfully', data: result });
});

export const deleteService = asyncHandler(async (req, res) => {
  await hotelService.deleteHotelService({
    serviceId: req.params.id,
    tenantId: req.tenant._id,
    callerUser: req.user,
    callerRole: req.role,
    membership: req.membership,
  });
  return sendSuccess(res, { statusCode: 200, message: 'Hotel service deactivated successfully', data: {} });
});

export const createServiceOrder = asyncHandler(async (req, res) => {
  const result = await hotelService.createServiceOrder({
    tenantId: req.tenant._id,
    payload: req.body,
    callerUser: req.user,
    callerRole: req.role,
    membership: req.membership,
  });
  return sendSuccess(res, { statusCode: 201, message: 'Service order created successfully', data: result });
});

export const getServiceOrders = asyncHandler(async (req, res) => {
  const result = await hotelService.listServiceOrders({
    tenantId: req.tenant._id,
    callerUser: req.user,
    callerRole: req.role,
    membership: req.membership,
    query: req.query,
  });
  return sendSuccess(res, { statusCode: 200, message: 'Service orders fetched successfully', data: result });
});

export const updateServiceOrderStatus = asyncHandler(async (req, res) => {
  const result = await hotelService.updateServiceOrderStatus({
    orderId: req.params.id,
    tenantId: req.tenant._id,
    status: req.body.status,
    callerUser: req.user,
    callerRole: req.role,
    membership: req.membership,
  });
  return sendSuccess(res, { statusCode: 200, message: 'Service order status updated successfully', data: result });
});

export const getTableReservations = asyncHandler(async (req, res) => {
  const result = await tableReservationService.listAdminTableReservations({
    tenantId: req.tenant._id,
    callerUser: req.user,
    callerRole: req.role,
    membership: req.membership,
    query: req.query,
  });
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Table reservations fetched successfully',
    data: result,
  });
});

export const updateTableReservationStatus = asyncHandler(async (req, res) => {
  const result = await tableReservationService.updateTableReservationStatus({
    reservationId: req.params.id,
    tenantId: req.tenant._id,
    status: req.body.status,
    adminNote: req.body.adminNote,
    callerUser: req.user,
    callerRole: req.role,
    membership: req.membership,
  });
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Table reservation status updated successfully',
    data: result,
  });
});
