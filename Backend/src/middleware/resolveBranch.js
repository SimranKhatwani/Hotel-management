import { BranchAssignment, Property, Tenant } from '../models/index.js';
import { ApiError } from '../utils/apiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ACCOUNT_TYPES, ENTITY_STATUS, SYSTEM_ROLE_CODES } from '../utils/constants.js';
import { isValidObjectId } from '../utils/rbacHelpers.js';

function extractRequestedBranchId(req) {
  return (
    req.params?.propertyId ||
    req.params?.branchId ||
    req.headers['x-branch-id'] ||
    req.headers['x-property-id'] ||
    req.query?.propertyId ||
    req.query?.branchId ||
    req.body?.propertyId ||
    req.body?.branchId ||
    null
  );
}

export function resolveBranchWithOptions({ allowInactive = false } = {}) {
  return asyncHandler(async (req, _res, next) => {
    if (!req.user) {
      throw new ApiError(401, 'Authentication required.');
    }

    const branchId = extractRequestedBranchId(req);
    if (!branchId) {
      throw new ApiError(400, 'Branch identifier (branchId or propertyId) is required.');
    }

    if (!isValidObjectId(branchId)) {
      throw new ApiError(400, 'Invalid branch identifier format.');
    }

    const branch = await Property.findById(branchId);
    if (!branch) {
      throw new ApiError(404, 'Hotel branch not found.');
    }

    if (!allowInactive && branch.status !== ENTITY_STATUS.ACTIVE) {
      throw new ApiError(403, 'Hotel branch is currently inactive.');
    }

    if (req.tenant) {
      if (branch.tenantId.toString() !== req.tenant._id.toString()) {
        throw new ApiError(403, 'Access denied: branch does not belong to your active tenant.');
      }
    } else if (req.user.accountType === ACCOUNT_TYPES.SUPER_ADMIN) {
      const tenant = await Tenant.findById(branch.tenantId);
      if (!tenant) {
        throw new ApiError(404, 'Parent tenant for branch not found.');
      }
      req.tenant = tenant;
    } else {
      throw new ApiError(403, 'Tenant context must be resolved before accessing a branch.');
    }

    req.branch = branch;
    req.property = branch;
    return next();
  });
}

/**
 * Resolves the target hotel branch (Property) and enforces tenant ownership of that branch.
 */
export const resolveBranch = resolveBranchWithOptions({ allowInactive: false });

/**
 * Enforces branch-level access control:
 * - SUPER_ADMIN: platform access
 * - TENANT_OWNER: automatic access to all branches belonging to their validated tenant
 * - Other staff: must have an ACTIVE BranchAssignment for this branch
 */
export const validateBranchAccess = asyncHandler(async (req, _res, next) => {
  if (!req.user) {
    throw new ApiError(401, 'Authentication required.');
  }

  if (!req.branch) {
    throw new ApiError(400, 'Branch context has not been resolved.');
  }

  if (req.user.accountType === ACCOUNT_TYPES.SUPER_ADMIN) {
    return next();
  }

  if (!req.tenant || !req.membership) {
    throw new ApiError(403, 'Tenant membership is required for branch access.');
  }

  if (req.branch.tenantId.toString() !== req.tenant._id.toString()) {
    throw new ApiError(403, 'Cross-tenant branch access is forbidden.');
  }

  if (req.role?.code === SYSTEM_ROLE_CODES.TENANT_OWNER) {
    return next();
  }

  const assignment = await BranchAssignment.findOne({
    membershipId: req.membership._id,
    propertyId: req.branch._id,
    status: ENTITY_STATUS.ACTIVE,
  });

  if (!assignment) {
    throw new ApiError(403, 'Access denied: you are not assigned to this hotel branch.');
  }

  req.branchAssignment = assignment;
  return next();
});
