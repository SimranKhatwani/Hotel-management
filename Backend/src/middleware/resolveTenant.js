import { Tenant, TenantMembership } from '../models/index.js';
import { ApiError } from '../utils/apiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ACCOUNT_TYPES, ENTITY_STATUS, MEMBERSHIP_STATUS, SYSTEM_ROLE_CODES } from '../utils/constants.js';
import { resolveMembershipPermissions, getPermissionCodesForRole, getSystemRoleByCode, isValidObjectId } from '../utils/rbacHelpers.js';

function extractRequestedTenantId(req) {
  return (
    req.params?.tenantId ||
    req.headers['x-tenant-id'] ||
    req.query?.tenantId ||
    req.body?.tenantId ||
    null
  );
}

/**
 * Resolves tenant context strictly from server-side memberships (never trusting raw frontend IDs).
 */
export const resolveTenant = asyncHandler(async (req, _res, next) => {
  if (!req.user) {
    throw new ApiError(401, 'Authentication required before resolving tenant.');
  }

  const requestedTenantId = extractRequestedTenantId(req);

  if (req.user.accountType === ACCOUNT_TYPES.SUPER_ADMIN) {
    const superAdminRole = await getSystemRoleByCode(SYSTEM_ROLE_CODES.SUPER_ADMIN);
    if (!superAdminRole) {
      throw new ApiError(500, 'SUPER_ADMIN system role is not seeded.');
    }

    req.role = superAdminRole;
    req.permissions = await getPermissionCodesForRole(superAdminRole._id);

    if (requestedTenantId) {
      if (!isValidObjectId(requestedTenantId)) {
        throw new ApiError(400, 'Invalid tenantId format.');
      }
      const tenant = await Tenant.findById(requestedTenantId);
      if (!tenant) {
        throw new ApiError(404, 'Tenant not found.');
      }
      req.tenant = tenant;
    }

    return next();
  }

  if (req.user.accountType === ACCOUNT_TYPES.CUSTOMER) {
    const customerRole = await getSystemRoleByCode(SYSTEM_ROLE_CODES.CUSTOMER);
    if (customerRole) {
      req.role = customerRole;
      req.permissions = await getPermissionCodesForRole(customerRole._id);
    }
    return next();
  }

  // TENANT_USER path: validate active TenantMembership in database
  let membership;

  if (requestedTenantId) {
    if (!isValidObjectId(requestedTenantId)) {
      throw new ApiError(400, 'Invalid tenantId format.');
    }

    membership = await TenantMembership.findOne({
      userId: req.user._id,
      tenantId: requestedTenantId,
      membershipStatus: MEMBERSHIP_STATUS.ACTIVE,
    })
      .populate('tenantId')
      .populate('roleId');

    if (!membership) {
      throw new ApiError(403, 'Access denied: you do not have an active membership for this tenant.');
    }
  } else {
    const activeMemberships = await TenantMembership.find({
      userId: req.user._id,
      membershipStatus: MEMBERSHIP_STATUS.ACTIVE,
    })
      .populate('tenantId')
      .populate('roleId');

    if (activeMemberships.length === 0) {
      throw new ApiError(403, 'Access denied: no active tenant membership found for this user.');
    }

    if (activeMemberships.length > 1) {
      throw new ApiError(400, 'Multiple tenant memberships found. Specify x-tenant-id header.');
    }

    membership = activeMemberships[0];
  }

  const tenant = membership.tenantId;
  const role = membership.roleId;

  if (!tenant || tenant.status !== ENTITY_STATUS.ACTIVE) {
    throw new ApiError(403, 'Tenant is inactive or does not exist.');
  }

  if (!role || role.status !== ENTITY_STATUS.ACTIVE) {
    throw new ApiError(403, 'Assigned role is inactive or missing.');
  }

  req.tenant = tenant;
  req.membership = membership;
  req.role = role;
  req.permissions = await resolveMembershipPermissions(membership, role);

  return next();
});

/**
 * Ensures the caller is authorized to operate within the resolved tenant and prevents cross-tenant IDOR.
 */
export const validateTenantOwnership = asyncHandler(async (req, _res, next) => {
  if (!req.user) {
    throw new ApiError(401, 'Authentication required.');
  }

  if (req.user.accountType === ACCOUNT_TYPES.SUPER_ADMIN) {
    return next();
  }

  if (req.user.accountType !== ACCOUNT_TYPES.TENANT_USER || !req.tenant || !req.membership) {
    throw new ApiError(403, 'Valid tenant membership is required to access this resource.');
  }

  const requestedTenantId = extractRequestedTenantId(req);
  if (requestedTenantId && requestedTenantId.toString() !== req.tenant._id.toString()) {
    throw new ApiError(403, 'Cross-tenant access is forbidden.');
  }

  return next();
});
