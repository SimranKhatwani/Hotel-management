import { sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import * as roleService from '../services/role.service.js';

export const getRoles = asyncHandler(async (req, res) => {
  const result = await roleService.listRoles({
    query: req.query,
    callerUser: req.user,
    resolvedTenant: req.tenant,
  });
  return sendSuccess(res, { statusCode: 200, message: 'Roles fetched successfully', data: result });
});

export const getRole = asyncHandler(async (req, res) => {
  const result = await roleService.getRoleById({
    roleId: req.params.id,
    callerUser: req.user,
    resolvedTenant: req.tenant,
  });
  return sendSuccess(res, { statusCode: 200, message: 'Role fetched successfully', data: result });
});

export const createRole = asyncHandler(async (req, res) => {
  const result = await roleService.createRole({
    payload: req.body,
    callerUser: req.user,
    resolvedTenant: req.tenant,
    callerPermissions: req.permissions,
  });
  return sendSuccess(res, { statusCode: 201, message: 'Role created successfully', data: result });
});

export const updateRole = asyncHandler(async (req, res) => {
  const result = await roleService.updateRole({
    roleId: req.params.id,
    payload: req.body,
    callerUser: req.user,
    resolvedTenant: req.tenant,
  });
  return sendSuccess(res, { statusCode: 200, message: 'Role updated successfully', data: result });
});

export const deleteRole = asyncHandler(async (req, res) => {
  await roleService.deleteRole({
    roleId: req.params.id,
    callerUser: req.user,
    resolvedTenant: req.tenant,
  });
  return sendSuccess(res, { statusCode: 200, message: 'Role deleted successfully', data: {} });
});

export const getRolePermissions = asyncHandler(async (req, res) => {
  const result = await roleService.getRolePermissions({
    roleId: req.params.id,
    callerUser: req.user,
    resolvedTenant: req.tenant,
  });
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Role permissions fetched successfully',
    data: result,
  });
});

export const updateRolePermissions = asyncHandler(async (req, res) => {
  const result = await roleService.replaceRolePermissions({
    roleId: req.params.id,
    permissionIds: req.body.permissionIds,
    callerUser: req.user,
    resolvedTenant: req.tenant,
    callerPermissions: req.permissions,
  });
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Role permissions updated successfully',
    data: result,
  });
});
