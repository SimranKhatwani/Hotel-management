import { sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import * as roomService from '../services/room.service.js';

export const createRoom = asyncHandler(async (req, res) => {
  const result = await roomService.createRoom({
    tenantId: req.tenant._id,
    propertyId: req.branch._id,
    payload: req.body,
  });
  return sendSuccess(res, { statusCode: 201, message: 'Room created successfully', data: result });
});

export const getRooms = asyncHandler(async (req, res) => {
  const result = await roomService.listRooms({
    tenantId: req.tenant._id,
    callerUser: req.user,
    callerRole: req.role,
    membership: req.membership,
    query: req.query,
  });
  return sendSuccess(res, { statusCode: 200, message: 'Rooms fetched successfully', data: result });
});

export const getRoom = asyncHandler(async (req, res) => {
  const result = await roomService.getRoomById({
    roomId: req.params.id,
    tenantId: req.tenant._id,
    callerUser: req.user,
    callerRole: req.role,
    membership: req.membership,
  });
  return sendSuccess(res, { statusCode: 200, message: 'Room fetched successfully', data: result });
});

export const updateRoom = asyncHandler(async (req, res) => {
  const result = await roomService.updateRoom({
    roomId: req.params.id,
    tenantId: req.tenant._id,
    payload: req.body,
    callerUser: req.user,
    callerRole: req.role,
    membership: req.membership,
  });
  return sendSuccess(res, { statusCode: 200, message: 'Room updated successfully', data: result });
});

export const updateRoomStatus = asyncHandler(async (req, res) => {
  const result = await roomService.updateRoomStatus({
    roomId: req.params.id,
    tenantId: req.tenant._id,
    status: req.body.status,
    callerUser: req.user,
    callerRole: req.role,
    membership: req.membership,
  });
  return sendSuccess(res, { statusCode: 200, message: 'Room status updated successfully', data: result });
});

export const deleteRoom = asyncHandler(async (req, res) => {
  await roomService.deleteRoom({
    roomId: req.params.id,
    tenantId: req.tenant._id,
    callerUser: req.user,
    callerRole: req.role,
    membership: req.membership,
  });
  return sendSuccess(res, { statusCode: 200, message: 'Room deleted successfully', data: {} });
});
