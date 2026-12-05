import { ApiError } from '../utils/apiError.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import * as branchService from '../services/branch.service.js';

export const createBranch = asyncHandler(async (req, res) => {
  if (!req.tenant?._id) {
    throw new ApiError(
      400,
      'Tenant context is required. Log in as a Tenant Owner/Staff or pass the x-tenant-id header.'
    );
  }

  const branch = await branchService.createBranch({
    tenantId: req.tenant._id,
    name: req.body.name,
    code: req.body.code,
    city: req.body.city,
  });

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Hotel branch created successfully',
    data: { branch },
  });
});

export const listBranches = asyncHandler(async (req, res) => {
  if (!req.tenant?._id) {
    throw new ApiError(
      400,
      'Tenant context is required. Log in as a Tenant Owner/Staff or pass the x-tenant-id header.'
    );
  }

  const result = await branchService.listAccessibleBranches({
    tenantId: req.tenant._id,
    callerUser: req.user,
    callerRole: req.role,
    membership: req.membership,
    query: req.query,
  });

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Hotel branches fetched successfully',
    data: result,
  });
});

export const getBranch = asyncHandler(async (req, res) => {
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Hotel branch fetched successfully',
    data: { branch: req.branch },
  });
});

export const updateBranch = asyncHandler(async (req, res) => {
  const branch = await branchService.updateBranch(req.branch, req.body, req.permissions);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Hotel branch updated successfully',
    data: { branch },
  });
});
