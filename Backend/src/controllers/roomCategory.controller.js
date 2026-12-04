import { sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import * as roomCategoryService from '../services/roomCategory.service.js';

export const createRoomCategory = asyncHandler(async (req, res) => {
  const result = await roomCategoryService.createRoomCategory({
    tenantId: req.tenant._id,
    propertyId: req.branch._id,
    payload: req.body,
  });
  return sendSuccess(res, { statusCode: 201, message: 'Room category created successfully', data: result });
});

export const getRoomCategories = asyncHandler(async (req, res) => {
  const result = await roomCategoryService.listRoomCategories({
    tenantId: req.tenant._id,
    callerUser: req.user,
    callerRole: req.role,
    membership: req.membership,
    query: req.query,
  });
  return sendSuccess(res, { statusCode: 200, message: 'Room categories fetched successfully', data: result });
});

export const getRoomCategory = asyncHandler(async (req, res) => {
  const result = await roomCategoryService.getRoomCategoryById({
    categoryId: req.params.id,
    tenantId: req.tenant._id,
    callerUser: req.user,
    callerRole: req.role,
    membership: req.membership,
  });
  return sendSuccess(res, { statusCode: 200, message: 'Room category fetched successfully', data: result });
});

export const updateRoomCategory = asyncHandler(async (req, res) => {
  const result = await roomCategoryService.updateRoomCategory({
    categoryId: req.params.id,
    tenantId: req.tenant._id,
    payload: req.body,
    callerUser: req.user,
    callerRole: req.role,
    membership: req.membership,
  });
  return sendSuccess(res, { statusCode: 200, message: 'Room category updated successfully', data: result });
});

export const deleteRoomCategory = asyncHandler(async (req, res) => {
  await roomCategoryService.deleteRoomCategory({
    categoryId: req.params.id,
    tenantId: req.tenant._id,
    callerUser: req.user,
    callerRole: req.role,
    membership: req.membership,
  });
  return sendSuccess(res, { statusCode: 200, message: 'Room category deleted successfully', data: {} });
});
