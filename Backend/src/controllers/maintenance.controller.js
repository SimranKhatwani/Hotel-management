import { sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import * as maintenanceService from '../services/maintenance.service.js';

export const createRequest = asyncHandler(async (req, res) => {
  const result = await maintenanceService.createMaintenanceRequest({
    tenantId: req.tenant._id,
    propertyId: req.branch._id,
    payload: req.body,
  });
  return sendSuccess(res, { statusCode: 201, message: 'Maintenance request created successfully', data: result });
});

export const getRequests = asyncHandler(async (req, res) => {
  const result = await maintenanceService.listMaintenanceRequests({
    tenantId: req.tenant._id,
    callerUser: req.user,
    callerRole: req.role,
    membership: req.membership,
    query: req.query,
  });
  return sendSuccess(res, { statusCode: 200, message: 'Maintenance requests fetched successfully', data: result });
});

export const getRequest = asyncHandler(async (req, res) => {
  const result = await maintenanceService.getMaintenanceById({
    requestId: req.params.id,
    tenantId: req.tenant._id,
    callerUser: req.user,
    callerRole: req.role,
    membership: req.membership,
  });
  return sendSuccess(res, { statusCode: 200, message: 'Maintenance request fetched successfully', data: result });
});

export const updateRequest = asyncHandler(async (req, res) => {
  const result = await maintenanceService.updateMaintenanceRequest({
    requestId: req.params.id,
    tenantId: req.tenant._id,
    payload: req.body,
    callerUser: req.user,
    callerRole: req.role,
    membership: req.membership,
  });
  return sendSuccess(res, { statusCode: 200, message: 'Maintenance request updated successfully', data: result });
});

export const updateRequestStatus = asyncHandler(async (req, res) => {
  const result = await maintenanceService.updateMaintenanceStatus({
    requestId: req.params.id,
    tenantId: req.tenant._id,
    status: req.body.status,
    callerUser: req.user,
    callerRole: req.role,
    membership: req.membership,
  });
  return sendSuccess(res, { statusCode: 200, message: 'Maintenance request status updated successfully', data: result });
});
