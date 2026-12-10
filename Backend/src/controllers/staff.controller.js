import { sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import * as staffService from '../services/staff.service.js';

export const listStaff = asyncHandler(async (req, res) => {
  const result = await staffService.listStaff({
    tenantId: req.tenant._id,
    query: req.query,
    callerUser: req.user,
    callerRole: req.role,
    callerMembership: req.membership,
  });

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Staff members fetched successfully',
    data: result,
  });
});

export const createStaff = asyncHandler(async (req, res) => {
  const staffMember = await staffService.createStaff({
    tenantId: req.tenant._id,
    payload: req.body,
    callerUser: req.user,
    callerRole: req.role,
    callerMembership: req.membership,
    callerPermissions: req.permissions,
  });

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Staff member created successfully',
    data: { staff: staffMember },
  });
});

export const getStaff = asyncHandler(async (req, res) => {
  const staffMember = await staffService.getStaffById({
    membershipId: req.params.id,
    tenantId: req.tenant._id,
    callerUser: req.user,
    callerRole: req.role,
    callerMembership: req.membership,
  });

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Staff member fetched successfully',
    data: { staff: staffMember },
  });
});

export const updateStaff = asyncHandler(async (req, res) => {
  const staffMember = await staffService.updateStaff({
    membershipId: req.params.id,
    tenantId: req.tenant._id,
    payload: req.body,
    callerUser: req.user,
    callerRole: req.role,
    callerMembership: req.membership,
    callerPermissions: req.permissions,
  });

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Staff member updated successfully',
    data: { staff: staffMember },
  });
});

export const updateStaffStatus = asyncHandler(async (req, res) => {
  const staffMember = await staffService.updateStaffStatus({
    membershipId: req.params.id,
    tenantId: req.tenant._id,
    status: req.body.status,
    callerUser: req.user,
    callerRole: req.role,
    callerMembership: req.membership,
  });

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Staff status updated successfully',
    data: { staff: staffMember },
  });
});

export const addBranchAssignments = asyncHandler(async (req, res) => {
  const propertyIds = req.body.propertyIds || (req.body.propertyId ? [req.body.propertyId] : []);
  const result = await staffService.assignBranchesToStaff({
    membershipId: req.params.id,
    tenantId: req.tenant._id,
    propertyIds,
    callerUser: req.user,
    callerRole: req.role,
    callerMembership: req.membership,
  });

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Branch assignment(s) added successfully',
    data: result,
  });
});

export const getBranchAssignments = asyncHandler(async (req, res) => {
  const result = await staffService.getStaffBranchAssignments({
    membershipId: req.params.id,
    tenantId: req.tenant._id,
    callerUser: req.user,
    callerRole: req.role,
    callerMembership: req.membership,
  });

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Branch assignments fetched successfully',
    data: result,
  });
});

export const deleteBranchAssignment = asyncHandler(async (req, res) => {
  await staffService.removeStaffBranchAssignment({
    membershipId: req.params.id,
    assignmentId: req.params.assignmentId,
    tenantId: req.tenant._id,
    callerUser: req.user,
    callerRole: req.role,
    callerMembership: req.membership,
  });

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Branch assignment removed successfully',
    data: {},
  });
});

export const getStaffModules = asyncHandler(async (_req, res) => {
  const result = staffService.listStaffModules();
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Admin modules catalog fetched successfully',
    data: result,
  });
});

export const updateStaffModules = asyncHandler(async (req, res) => {
  const staffMember = await staffService.updateStaffModules({
    membershipId: req.params.id,
    tenantId: req.tenant._id,
    allowedModules: req.body.allowedModules ?? null,
    callerUser: req.user,
    callerRole: req.role,
    callerMembership: req.membership,
    callerPermissions: req.permissions,
  });

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Staff module permissions updated successfully',
    data: { staff: staffMember },
  });
});
