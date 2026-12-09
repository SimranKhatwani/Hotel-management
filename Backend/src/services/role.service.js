import { Permission, Role, RolePermission, TenantMembership } from '../models/index.js';
import { ApiError } from '../utils/apiError.js';
import {
  ACCOUNT_TYPES,
  ENTITY_STATUS,
  MEMBERSHIP_STATUS,
  PROTECTED_SYSTEM_ROLE_SET,
  ROLE_SCOPES,
} from '../utils/constants.js';
import { clearRbacCache, isValidObjectId, parsePagination } from '../utils/rbacHelpers.js';
import { recordAuditLog } from './audit.service.js';

function assertRoleVisibleToCaller(role, callerUser, resolvedTenant) {
  if (callerUser.accountType === ACCOUNT_TYPES.SUPER_ADMIN) {
    return;
  }

  if (role.isSystemRole) {
    if (role.scope === ROLE_SCOPES.PLATFORM) {
      throw new ApiError(403, 'Access denied: platform system roles are not accessible to tenants.');
    }
    return;
  }

  if (!resolvedTenant || !role.tenantId || role.tenantId.toString() !== resolvedTenant._id.toString()) {
    throw new ApiError(403, 'Access denied: role belongs to another tenant.');
  }
}

async function validateAssignablePermissions(permissionIds, callerPermissions, callerUser) {
  if (!Array.isArray(permissionIds)) {
    throw new ApiError(400, 'permissionIds must be an array.');
  }

  const uniqueIds = [...new Set(permissionIds.map(String))];
  for (const id of uniqueIds) {
    if (!isValidObjectId(id)) {
      throw new ApiError(400, `Invalid permissionId: ${id}`);
    }
  }

  const permissions = await Permission.find({ _id: { $in: uniqueIds } }).lean();
  if (permissions.length !== uniqueIds.length) {
    throw new ApiError(400, 'One or more permissionIds do not exist.');
  }

  if (callerUser.accountType !== ACCOUNT_TYPES.SUPER_ADMIN) {
    const unauthorized = permissions.filter((p) => !callerPermissions.has(p.code));
    if (unauthorized.length > 0) {
      throw new ApiError(
        403,
        `Privilege escalation denied: you cannot assign permissions you do not hold (${unauthorized
          .map((p) => p.code)
          .join(', ')}).`
      );
    }
  }

  return permissions;
}

export async function listRoles({ query, callerUser, resolvedTenant }) {
  const { page, limit, skip } = parsePagination(query);
  const filter = {};

  if (callerUser.accountType === ACCOUNT_TYPES.SUPER_ADMIN) {
    if (query.tenantId) {
      if (!isValidObjectId(query.tenantId)) {
        throw new ApiError(400, 'Invalid tenantId filter.');
      }
      filter.$or = [{ tenantId: null }, { tenantId: query.tenantId }];
    }
  } else {
    filter.$or = [
      { isSystemRole: true, tenantId: null, scope: { $in: [ROLE_SCOPES.TENANT, ROLE_SCOPES.BRANCH] } },
      { isSystemRole: false, tenantId: resolvedTenant._id },
    ];
  }

  if (query.scope) {
    filter.scope = query.scope.toUpperCase();
  }

  if (query.status) {
    filter.status = query.status.toUpperCase();
  }

  const [roles, total] = await Promise.all([
    Role.find(filter).sort({ isSystemRole: -1, createdAt: 1 }).skip(skip).limit(limit).lean(),
    Role.countDocuments(filter),
  ]);

  return {
    roles,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
}

export async function getRoleById({ roleId, callerUser, resolvedTenant }) {
  if (!isValidObjectId(roleId)) {
    throw new ApiError(400, 'Invalid role ID format.');
  }

  const role = await Role.findById(roleId).lean();
  if (!role) {
    throw new ApiError(404, 'Role not found.');
  }

  assertRoleVisibleToCaller(role, callerUser, resolvedTenant);

  const mappings = await RolePermission.find({ roleId: role._id })
    .populate({ path: 'permissionId', select: 'name code module description' })
    .lean();

  const permissions = mappings.map((m) => m.permissionId).filter(Boolean);

  return { role, permissions };
}

export async function createRole({ payload, callerUser, resolvedTenant, callerPermissions }) {
  const { name, code, description, scope, permissionIds = [] } = payload;
  const normalizedCode = code.trim().toUpperCase();

  if (PROTECTED_SYSTEM_ROLE_SET.has(normalizedCode)) {
    throw new ApiError(400, `Role code '${normalizedCode}' is reserved for system roles.`);
  }

  const normalizedScope = scope.toUpperCase();
  let targetTenantId = null;

  if (callerUser.accountType === ACCOUNT_TYPES.SUPER_ADMIN) {
    targetTenantId = payload.tenantId || resolvedTenant?._id || null;
    if (normalizedScope === ROLE_SCOPES.PLATFORM && targetTenantId) {
      throw new ApiError(400, 'PLATFORM-scoped roles cannot belong to a specific tenant.');
    }
  } else {
    if (!resolvedTenant) {
      throw new ApiError(403, 'Tenant context is required to create a custom role.');
    }
    if (normalizedScope === ROLE_SCOPES.PLATFORM) {
      throw new ApiError(403, 'Tenant administrators cannot create PLATFORM-scoped roles.');
    }
    targetTenantId = resolvedTenant._id;
  }

  const existing = await Role.findOne({ code: normalizedCode, tenantId: targetTenantId });
  if (existing) {
    throw new ApiError(409, `A role with code '${normalizedCode}' already exists in this scope.`);
  }

  const validPermissions = permissionIds.length
    ? await validateAssignablePermissions(permissionIds, callerPermissions, callerUser)
    : [];

  const role = await Role.create({
    name: name.trim(),
    code: normalizedCode,
    description: description?.trim() || '',
    scope: normalizedScope,
    isSystemRole: false,
    tenantId: targetTenantId,
    status: ENTITY_STATUS.ACTIVE,
  });

  if (validPermissions.length > 0) {
    await RolePermission.insertMany(
      validPermissions.map((p) => ({
        roleId: role._id,
        permissionId: p._id,
      }))
    );
  }

  clearRbacCache();

  await recordAuditLog({
    tenantId: role.tenantId,
    userId: callerUser._id,
    action: 'ROLE_PERMISSIONS_UPDATED',
    entityType: 'Role',
    entityId: role._id,
    metadata: { roleCode: role.code, permissionCount: validPermissions.length },
  });

  return { role: role.toJSON(), permissions: validPermissions };
}

export async function updateRole({ roleId, payload, callerUser, resolvedTenant }) {
  if (!isValidObjectId(roleId)) {
    throw new ApiError(400, 'Invalid role ID format.');
  }

  const role = await Role.findById(roleId);
  if (!role) {
    throw new ApiError(404, 'Role not found.');
  }

  if (role.isSystemRole) {
    throw new ApiError(403, 'Protected system roles cannot be modified.');
  }

  assertRoleVisibleToCaller(role, callerUser, resolvedTenant);

  if (payload.code) {
    const normalizedCode = payload.code.trim().toUpperCase();
    if (PROTECTED_SYSTEM_ROLE_SET.has(normalizedCode)) {
      throw new ApiError(400, `Role code '${normalizedCode}' is reserved for system roles.`);
    }
    role.code = normalizedCode;
  }

  if (payload.name !== undefined) role.name = payload.name.trim();
  if (payload.description !== undefined) role.description = payload.description.trim();
  if (payload.status !== undefined) role.status = payload.status.toUpperCase();

  if (payload.scope !== undefined) {
    const nextScope = payload.scope.toUpperCase();
    if (callerUser.accountType !== ACCOUNT_TYPES.SUPER_ADMIN && nextScope === ROLE_SCOPES.PLATFORM) {
      throw new ApiError(403, 'Tenant administrators cannot assign PLATFORM scope.');
    }
    role.scope = nextScope;
  }

  await role.save();
  clearRbacCache();
  return { role: role.toJSON() };
}

export async function deleteRole({ roleId, callerUser, resolvedTenant }) {
  if (!isValidObjectId(roleId)) {
    throw new ApiError(400, 'Invalid role ID format.');
  }

  const role = await Role.findById(roleId);
  if (!role) {
    throw new ApiError(404, 'Role not found.');
  }

  if (role.isSystemRole) {
    throw new ApiError(403, 'Protected system roles cannot be deleted.');
  }

  assertRoleVisibleToCaller(role, callerUser, resolvedTenant);

  const activeAssignments = await TenantMembership.countDocuments({
    roleId: role._id,
    membershipStatus: MEMBERSHIP_STATUS.ACTIVE,
  });

  if (activeAssignments > 0) {
    throw new ApiError(409, 'Cannot delete role while active staff members are assigned to it.');
  }

  await Promise.all([
    RolePermission.deleteMany({ roleId: role._id }),
    Role.deleteOne({ _id: role._id }),
  ]);
  clearRbacCache();
}

export async function getRolePermissions({ roleId, callerUser, resolvedTenant }) {
  const { role, permissions } = await getRoleById({ roleId, callerUser, resolvedTenant });
  return { roleId: role._id, roleCode: role.code, permissions };
}

export async function replaceRolePermissions({
  roleId,
  permissionIds,
  callerUser,
  resolvedTenant,
  callerPermissions,
}) {
  if (!isValidObjectId(roleId)) {
    throw new ApiError(400, 'Invalid role ID format.');
  }

  const role = await Role.findById(roleId);
  if (!role) {
    throw new ApiError(404, 'Role not found.');
  }

  if (role.isSystemRole) {
    throw new ApiError(403, 'Protected system role permissions cannot be modified.');
  }

  assertRoleVisibleToCaller(role, callerUser, resolvedTenant);

  const validPermissions = await validateAssignablePermissions(
    permissionIds,
    callerPermissions,
    callerUser
  );

  await RolePermission.deleteMany({ roleId: role._id });
  if (validPermissions.length > 0) {
    await RolePermission.insertMany(
      validPermissions.map((p) => ({
        roleId: role._id,
        permissionId: p._id,
      }))
    );
  }

  clearRbacCache();

  await recordAuditLog({
    tenantId: role.tenantId,
    userId: callerUser._id,
    action: 'ROLE_PERMISSIONS_UPDATED',
    entityType: 'Role',
    entityId: role._id,
    metadata: { roleCode: role.code, permissionCount: validPermissions.length },
  });

  return {
    roleId: role._id,
    roleCode: role.code,
    permissions: validPermissions,
  };
}
