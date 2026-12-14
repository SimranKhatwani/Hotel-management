import { sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import * as diningTableService from '../services/diningTable.service.js';
import * as diningOrderService from '../services/diningOrder.service.js';
import * as tableReservationService from '../services/tableReservation.service.js';

export const getTables = asyncHandler(async (req, res) => {
  const result = await diningTableService.listDiningTables({
    tenantId: req.tenant._id,
    callerUser: req.user,
    callerRole: req.role,
    membership: req.membership,
    query: req.query,
  });
  return sendSuccess(res, { statusCode: 200, message: 'Dining tables fetched successfully', data: result });
});

export const createTable = asyncHandler(async (req, res) => {
  const result = await diningTableService.createDiningTable({
    tenantId: req.tenant._id,
    propertyId: req.branch._id,
    payload: req.body,
  });
  return sendSuccess(res, { statusCode: 201, message: 'Dining table created successfully', data: result });
});

export const updateTable = asyncHandler(async (req, res) => {
  const result = await diningTableService.updateDiningTable({
    tableId: req.params.id,
    tenantId: req.tenant._id,
    payload: req.body,
    callerUser: req.user,
    callerRole: req.role,
    membership: req.membership,
  });
  return sendSuccess(res, { statusCode: 200, message: 'Dining table updated successfully', data: result });
});

export const deleteTable = asyncHandler(async (req, res) => {
  const result = await diningTableService.deleteDiningTable({
    tableId: req.params.id,
    tenantId: req.tenant._id,
    callerUser: req.user,
    callerRole: req.role,
    membership: req.membership,
  });
  return sendSuccess(res, { statusCode: 200, message: 'Dining table deactivated successfully', data: result });
});

export const getOrders = asyncHandler(async (req, res) => {
  const result = await diningOrderService.listDiningOrders({
    tenantId: req.tenant._id,
    callerUser: req.user,
    callerRole: req.role,
    membership: req.membership,
    query: req.query,
  });
  return sendSuccess(res, { statusCode: 200, message: 'Dining orders fetched successfully', data: result });
});

export const createRestaurantOrder = asyncHandler(async (req, res) => {
  const result = await diningOrderService.createRestaurantOrder({
    tenantId: req.tenant._id,
    propertyId: req.branch._id,
    payload: req.body,
    callerUser: req.user,
  });
  return sendSuccess(res, { statusCode: 201, message: 'Restaurant order created successfully', data: result });
});

export const createAdminRoomServiceOrder = asyncHandler(async (req, res) => {
  const result = await diningOrderService.createRoomServiceOrder({
    callerUser: req.user,
    callerRole: req.role,
    membership: req.membership,
    tenantId: req.tenant._id,
    payload: req.body,
  });
  return sendSuccess(res, { statusCode: 201, message: 'Room Service order created successfully', data: result });
});

export const updateOrderStatus = asyncHandler(async (req, res) => {
  const result = await diningOrderService.updateDiningOrderStatus({
    orderId: req.params.id,
    tenantId: req.tenant._id,
    nextStatus: req.body.status,
    note: req.body.note,
    callerUser: req.user,
    callerRole: req.role,
    membership: req.membership,
  });
  return sendSuccess(res, { statusCode: 200, message: 'Order status updated successfully', data: result });
});

export const getBills = asyncHandler(async (req, res) => {
  const result = await diningOrderService.listRestaurantBills({
    tenantId: req.tenant._id,
    callerUser: req.user,
    callerRole: req.role,
    membership: req.membership,
    query: req.query,
  });
  return sendSuccess(res, { statusCode: 200, message: 'Restaurant bills fetched successfully', data: result });
});

export const getBill = asyncHandler(async (req, res) => {
  const result = await diningOrderService.getRestaurantBill({
    billId: req.params.id,
    tenantId: req.tenant._id,
    callerUser: req.user,
    callerRole: req.role,
    membership: req.membership,
  });
  return sendSuccess(res, { statusCode: 200, message: 'Restaurant bill fetched successfully', data: result });
});

export const payBill = asyncHandler(async (req, res) => {
  const result = await diningOrderService.payRestaurantBill({
    billId: req.params.id,
    tenantId: req.tenant._id,
    payload: req.body,
    callerUser: req.user,
    callerRole: req.role,
    membership: req.membership,
  });
  return sendSuccess(res, { statusCode: 200, message: 'Restaurant bill settled successfully', data: result });
});

export const updateReservationDetails = asyncHandler(async (req, res) => {
  const result = await tableReservationService.updateTableReservationStatus({
    reservationId: req.params.id,
    tenantId: req.tenant._id,
    status: req.body.status,
    tableId: req.body.tableId,
    tableNumber: req.body.tableNumber,
    adminNote: req.body.adminNote,
    callerUser: req.user,
    callerRole: req.role,
    membership: req.membership,
  });
  return sendSuccess(res, { statusCode: 200, message: 'Table reservation updated successfully', data: result });
});
