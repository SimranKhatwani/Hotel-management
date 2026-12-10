import mongoose from 'mongoose';
import {
  BranchAssignment,
  Property,
  Role,
  RolePermission,
  TenantMembership,
} from '../models/index.js';
import { ApiError } from './apiError.js';
import { ACCOUNT_TYPES, ENTITY_STATUS, MEMBERSHIP_STATUS, SYSTEM_ROLE_CODES } from './constants.js';
import { computeEffectivePermissions } from './moduleCatalog.js';

const RBAC_CACHE_TTL_MS = 15000;
const rolePermissionCache = new Map();
const systemRoleCache = new Map();

export function clearRbacCache() {
  rolePermissionCache.clear();
  systemRoleCache.clear();
}

/**
 * Fetches active permission codes assigned to a given roleId (with short-TTL cache).
 */
export async function getPermissionCodesForRole(roleId) {
  const key = String(roleId);
  const cached = rolePermissionCache.get(key);
  if (cached && cached.expiresAt > Date.now()) {
    return new Set(cached.codes);
  }

  const mappings = await RolePermission.find({ roleId })
    .populate({ path: 'permissionId', select: 'code' })
    .lean();

  const codes = new Set();
  for (const mapping of mappings) {
    if (mapping.permissionId?.code) {
      codes.add(mapping.permissionId.code);
    }
  }
  rolePermissionCache.set(key, {
    codes: Array.from(codes),
    expiresAt: Date.now() + RBAC_CACHE_TTL_MS,
  });
  return codes;
}

/**
 * Resolves effective permissions for a tenant membership after applying per-member `allowedModules`.
 */
export async function resolveMembershipPermissions(membership, role = null) {
  const roleObj = role || (typeof membership?.roleId === 'object' ? membership.roleId : null);
  const roleId = roleObj?._id || membership?.roleId;
  const rolePermissions = roleId ? await getPermissionCodesForRole(roleId) : new Set();
  return computeEffectivePermissions(rolePermissions, roleObj?.code, membership?.allowedModules);
}

/**
 * Fetches a system role by its unique code (with short-TTL cache).
 */
export async function getSystemRoleByCode(code) {
  const normalized = code.toUpperCase();
  const cached = systemRoleCache.get(normalized);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.role;
  }

  const role = await Role.findOne({
    code: normalized,
    tenantId: null,
    status: ENTITY_STATUS.ACTIVE,
  }).lean();
  if (role) {
    systemRoleCache.set(normalized, {
      role,
      expiresAt: Date.now() + RBAC_CACHE_TTL_MS,
    });
  }
  return role;
}

export function isValidObjectId(value) {
  return typeof value === 'string' ? mongoose.Types.ObjectId.isValid(value) : value instanceof mongoose.Types.ObjectId;
}

/**
 * Parses standard page/limit pagination query parameters with safe upper bounds.
 */
export function parsePagination(query = {}, { defaultLimit = 20, maxLimit = 100 } = {}) {
  const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
  const rawLimit = Number.parseInt(query.limit, 10) || defaultLimit;
  const limit = Math.min(maxLimit, Math.max(1, rawLimit));
  const skip = (page - 1) * limit;
  return { page, limit, skip };
}

/**
 * Resolves the propertyId filter for list queries while enforcing tenant ownership
 * and branch assignment restrictions for non-owner staff.
 */
export async function getAccessibleBranchFilter({
  tenantId,
  callerUser,
  callerRole,
  membership,
  requestedPropertyId = null,
}) {
  if (requestedPropertyId) {
    if (!isValidObjectId(requestedPropertyId)) {
      throw new ApiError(400, 'Invalid propertyId format.');
    }

    const branch = await Property.findOne({ _id: requestedPropertyId, tenantId }).lean();
    if (!branch) {
      throw new ApiError(403, 'Branch not found or does not belong to your tenant.');
    }

    if (
      callerUser.accountType !== ACCOUNT_TYPES.SUPER_ADMIN &&
      callerRole?.code !== SYSTEM_ROLE_CODES.TENANT_OWNER
    ) {
      const assigned = await BranchAssignment.findOne({
        membershipId: membership._id,
        propertyId: branch._id,
        status: ENTITY_STATUS.ACTIVE,
      }).lean();

      if (!assigned) {
        throw new ApiError(403, 'Access denied: you are not assigned to this branch.');
      }
    }

    return branch._id;
  }

  if (
    callerUser.accountType !== ACCOUNT_TYPES.SUPER_ADMIN &&
    callerRole?.code !== SYSTEM_ROLE_CODES.TENANT_OWNER
  ) {
    const assignments = await BranchAssignment.find({
      membershipId: membership._id,
      status: ENTITY_STATUS.ACTIVE,
    }).lean();
    return { $in: assignments.map((a) => a.propertyId) };
  }

  return null;
}

/**
 * Verifies tenant ownership and branch assignment when accessing an existing entity by :id.
 */
export async function assertPropertyAccess({
  propertyId,
  tenantId,
  callerUser,
  callerRole,
  membership,
}) {
  if (!propertyId) {
    throw new ApiError(400, 'Property reference missing.');
  }

  const branch = await Property.findOne({ _id: propertyId, tenantId }).lean();
  if (!branch) {
    throw new ApiError(403, 'Access denied: property does not belong to your tenant.');
  }

  if (
    callerUser.accountType !== ACCOUNT_TYPES.SUPER_ADMIN &&
    callerRole?.code !== SYSTEM_ROLE_CODES.TENANT_OWNER
  ) {
    const assigned = await BranchAssignment.findOne({
      membershipId: membership._id,
      propertyId: branch._id,
      status: ENTITY_STATUS.ACTIVE,
    }).lean();

    if (!assigned) {
      throw new ApiError(403, 'Access denied: you are not assigned to this branch.');
    }
  }

  return branch;
}

/**
 * Validates that a staffId references an active tenant membership assigned to the given branch
 * (or holding TENANT_OWNER role). Returns null when staffId is omitted.
 */
export async function assertValidBranchStaff(staffId, tenantId, propertyId) {
  if (!staffId) return null;
  if (!isValidObjectId(staffId)) {
    throw new ApiError(400, 'Invalid staffId format.');
  }

  const membership = await TenantMembership.findOne({
    _id: staffId,
    tenantId,
    membershipStatus: MEMBERSHIP_STATUS.ACTIVE,
  })
    .populate('roleId')
    .lean();

  if (!membership) {
    throw new ApiError(404, 'Active staff membership not found in this tenant.');
  }

  if (membership.roleId?.code !== SYSTEM_ROLE_CODES.TENANT_OWNER) {
    const branchAssign = await BranchAssignment.findOne({
      membershipId: membership._id,
      propertyId,
      status: ENTITY_STATUS.ACTIVE,
    }).lean();

    if (!branchAssign) {
      throw new ApiError(403, 'Target staff member is not assigned to this branch.');
    }
  }

  return membership;
}
