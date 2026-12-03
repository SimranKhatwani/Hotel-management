import { ApiError } from '../utils/apiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ACCOUNT_TYPES, SYSTEM_ROLE_CODES } from '../utils/constants.js';
import { getPermissionCodesForRole, getSystemRoleByCode } from '../utils/rbacHelpers.js';

async function ensureRoleAndPermissions(req) {
  if (req.permissions instanceof Set && req.role) {
    return;
  }

  if (req.user.accountType === ACCOUNT_TYPES.SUPER_ADMIN) {
    const role = await getSystemRoleByCode(SYSTEM_ROLE_CODES.SUPER_ADMIN);
    if (!role) {
      throw new ApiError(500, 'SUPER_ADMIN system role is not seeded.');
    }
    req.role = role;
    req.permissions = await getPermissionCodesForRole(role._id);
    return;
  }

  if (req.user.accountType === ACCOUNT_TYPES.CUSTOMER) {
    const role = await getSystemRoleByCode(SYSTEM_ROLE_CODES.CUSTOMER);
    if (!role) {
      throw new ApiError(500, 'CUSTOMER system role is not seeded.');
    }
    req.role = role;
    req.permissions = await getPermissionCodesForRole(role._id);
    return;
  }

  throw new ApiError(403, 'Tenant context and role membership must be resolved.');
}

/**
 * Restricts route access to users holding one of the allowed role codes.
 */
export function authorizeRole(...allowedRoles) {
  const normalizedAllowed = allowedRoles.map((r) => r.toUpperCase());

  return asyncHandler(async (req, _res, next) => {
    if (!req.user) {
      throw new ApiError(401, 'Authentication required.');
    }

    await ensureRoleAndPermissions(req);

    const userRoleCode = req.role?.code?.toUpperCase();
    if (!userRoleCode || !normalizedAllowed.includes(userRoleCode)) {
      throw new ApiError(403, 'Access denied: insufficient role privileges.');
    }

    next();
  });
}

/**
 * Restricts route access to users holding all specified permission codes.
 */
export function authorizePermission(...requiredPermissions) {
  const normalizedRequired = requiredPermissions.map((p) => p.toLowerCase());

  return asyncHandler(async (req, _res, next) => {
    if (!req.user) {
      throw new ApiError(401, 'Authentication required.');
    }

    await ensureRoleAndPermissions(req);

    const missing = normalizedRequired.filter((perm) => !req.permissions.has(perm));
    if (missing.length > 0) {
      throw new ApiError(403, `Access denied: missing required permission(s): ${missing.join(', ')}`);
    }

    next();
  });
}
