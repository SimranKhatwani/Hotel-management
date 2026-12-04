import { sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import * as tenantService from '../services/tenant.service.js';

export const onboardTenant = asyncHandler(async (req, res) => {
  const result = await tenantService.onboardTenant(req.body);
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Tenant and Tenant Owner onboarded successfully',
    data: result,
  });
});

export const getTenants = asyncHandler(async (req, res) => {
  const result = await tenantService.listTenants({
    callerUser: req.user,
    resolvedTenant: req.tenant,
    query: req.query,
  });
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Tenants fetched successfully',
    data: result,
  });
});

export const getTenant = asyncHandler(async (req, res) => {
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Tenant fetched successfully',
    data: { tenant: req.tenant },
  });
});

export const updateTenant = asyncHandler(async (req, res) => {
  const updated = await tenantService.updateTenant(req.tenant, req.body);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Tenant updated successfully',
    data: { tenant: updated },
  });
});
