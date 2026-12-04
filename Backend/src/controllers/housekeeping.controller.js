import { sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import * as housekeepingService from '../services/housekeeping.service.js';

export const createTask = asyncHandler(async (req, res) => {
  const result = await housekeepingService.createHousekeepingTask({
    tenantId: req.tenant._id,
    propertyId: req.branch._id,
    payload: req.body,
  });
  return sendSuccess(res, { statusCode: 201, message: 'Housekeeping task created successfully', data: result });
});

export const getTasks = asyncHandler(async (req, res) => {
  const result = await housekeepingService.listHousekeepingTasks({
    tenantId: req.tenant._id,
    callerUser: req.user,
    callerRole: req.role,
    membership: req.membership,
    query: req.query,
  });
  return sendSuccess(res, { statusCode: 200, message: 'Housekeeping tasks fetched successfully', data: result });
});

export const getTask = asyncHandler(async (req, res) => {
  const result = await housekeepingService.getHousekeepingTaskById({
    taskId: req.params.id,
    tenantId: req.tenant._id,
    callerUser: req.user,
    callerRole: req.role,
    membership: req.membership,
  });
  return sendSuccess(res, { statusCode: 200, message: 'Housekeeping task fetched successfully', data: result });
});

export const updateTask = asyncHandler(async (req, res) => {
  const result = await housekeepingService.updateHousekeepingTask({
    taskId: req.params.id,
    tenantId: req.tenant._id,
    payload: req.body,
    callerUser: req.user,
    callerRole: req.role,
    membership: req.membership,
  });
  return sendSuccess(res, { statusCode: 200, message: 'Housekeeping task updated successfully', data: result });
});

export const updateTaskStatus = asyncHandler(async (req, res) => {
  const result = await housekeepingService.updateHousekeepingTaskStatus({
    taskId: req.params.id,
    tenantId: req.tenant._id,
    status: req.body.status,
    inspectionPassed: Boolean(req.body.inspectionPassed),
    callerUser: req.user,
    callerRole: req.role,
    membership: req.membership,
  });
  return sendSuccess(res, { statusCode: 200, message: 'Housekeeping task status updated successfully', data: result });
});
