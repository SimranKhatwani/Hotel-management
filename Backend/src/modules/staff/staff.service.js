import {
  BranchAssignment,
  Property,
  Role,
  TenantMembership,
  User,
} from '../../models/index.js';
import { ApiError } from '../../utils/apiError.js';
import {
  ACCOUNT_TYPES,
  ENTITY_STATUS,
  MEMBERSHIP_STATUS,
  ROLE_SCOPES,
  SYSTEM_ROLE_CODES,
  USER_STATUS,
} from '../../utils/constants.js';
import {
  getPermissionCodesForRole,
  isValidObjectId,
  parsePagination,
} from '../../utils/rbacHelpers.js';

/**
 * Validates that a role can be assigned to tenant staff and does not escalate caller privileges.
 */
async function validateStaffRoleAssignment({ roleId, tenantId, callerUser, callerPermissions }) {
  if (!isValidObjectId(roleId)) {
    throw new ApiError(400, 'Invalid roleId format.');
  }

  const role = await Role.findById(roleId).lean();
  if (!role || role.status !== ENTITY_STATUS.ACTIVE) {
    throw new ApiError(404, 'Target role not found or is inactive.');
  }

  if (role.code === SYSTEM_ROLE_CODES.SUPER_ADMIN || role.code === SYSTEM_ROLE_CODES.CUSTOMER) {
    throw new ApiError(403, `Role '${role.code}' cannot be assigned as a tenant staff role.`);
  }

  if (role.scope === ROLE_SCOPES.PLATFORM) {
    throw new ApiError(403, 'PLATFORM-scoped roles cannot be assigned to tenant staff.');
  }

  if (!role.isSystemRole && (!role.tenantId || role.tenantId.toString() !== tenantId.toString())) {
    throw new ApiError(403, 'Cross-tenant role assignment is forbidden.');
  }

  if (callerUser.accountType !== ACCOUNT_TYPES.SUPER_ADMIN) {
    if (role.code === SYSTEM_ROLE_CODES.TENANT_OWNER) {
      throw new ApiError(403, 'TENANT_OWNER role can only be assigned during authorized tenant onboarding.');
    }

    const targetPermissions = await getPermissionCodesForRole(role._id);
    for (const perm of targetPermissions) {
      if (!callerPermissions.has(perm)) {
        throw new ApiError(
          403,
          `Privilege escalation denied: cannot assign role '${role.code}' containing permission '${perm}' that you do not hold.`
        );
      }
    }
  }

  return role;
}

/**
 * Validates that all target branch (Property) IDs exist and belong strictly to the active tenant.
 */
async function validateTenantBranches(propertyIds, tenantId) {
  if (!Array.isArray(propertyIds) || propertyIds.length === 0) {
    return [];
  }

  const uniqueIds = [...new Set(propertyIds.map(String))];
  for (const id of uniqueIds) {
    if (!isValidObjectId(id)) {
      throw new ApiError(400, `Invalid branch/property ID format: ${id}`);
    }
  }

  const branches = await Property.find({ _id: { $in: uniqueIds } }).lean();
  if (branches.length !== uniqueIds.length) {
    throw new ApiError(404, 'One or more target branches were not found.');
  }

  const crossTenantBranch = branches.find((b) => b.tenantId.toString() !== tenantId.toString());
  if (crossTenantBranch) {
    throw new ApiError(403, 'Cross-tenant branch assignment is forbidden.');
  }

  const inactiveBranch = branches.find((b) => b.status !== ENTITY_STATUS.ACTIVE);
  if (inactiveBranch) {
    throw new ApiError(400, `Branch '${inactiveBranch.name}' is inactive.`);
  }

  return branches;
}

async function getFormattedStaffMember(membershipId, tenantId) {
  const membership = await TenantMembership.findOne({ _id: membershipId, tenantId })
    .populate({ path: 'userId', select: 'name email phone accountType status lastLoginAt createdAt' })
    .populate({ path: 'roleId', select: 'name code scope isSystemRole status' })
    .lean();

  if (!membership) {
    throw new ApiError(404, 'Staff member not found in this tenant.');
  }

  const assignments = await BranchAssignment.find({ membershipId: membership._id })
    .populate({ path: 'propertyId', select: 'name code city status' })
    .lean();

  return {
    ...membership,
    branchAssignments: assignments,
  };
}

export async function listStaff({ tenantId, query }) {
  const { page, limit, skip } = parsePagination(query);
  const filter = { tenantId };

  if (query.status) {
    filter.membershipStatus = query.status.toUpperCase();
  }

  if (query.roleId) {
    if (!isValidObjectId(query.roleId)) {
      throw new ApiError(400, 'Invalid roleId filter.');
    }
    filter.roleId = query.roleId;
  }

  const [memberships, total] = await Promise.all([
    TenantMembership.find(filter)
      .populate({ path: 'userId', select: 'name email phone accountType status lastLoginAt' })
      .populate({ path: 'roleId', select: 'name code scope isSystemRole status' })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    TenantMembership.countDocuments(filter),
  ]);

  const membershipIds = memberships.map((m) => m._id);
  const assignments = await BranchAssignment.find({
    membershipId: { $in: membershipIds },
    status: ENTITY_STATUS.ACTIVE,
  })
    .populate({ path: 'propertyId', select: 'name code city status' })
    .lean();

  const assignmentsByMembership = new Map();
  for (const assignment of assignments) {
    const key = assignment.membershipId.toString();
    if (!assignmentsByMembership.has(key)) {
      assignmentsByMembership.set(key, []);
    }
    assignmentsByMembership.get(key).push(assignment);
  }

  const staff = memberships.map((m) => ({
    ...m,
    branchAssignments: assignmentsByMembership.get(m._id.toString()) || [],
  }));

  return {
    staff,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
}

export async function createStaff({ tenantId, payload, callerUser, callerPermissions }) {
  const { name, email, password, phone, roleId, branchIds = [] } = payload;

  // Future Phase Hook: Enforce subscription-based staff limit before creating membership.
  // e.g. await subscriptionService.assertWithinStaffLimit(tenantId);

  const role = await validateStaffRoleAssignment({
    roleId,
    tenantId,
    callerUser,
    callerPermissions,
  });

  const branches = await validateTenantBranches(branchIds, tenantId);

  const normalizedEmail = email.trim().toLowerCase();
  let user = await User.findOne({ email: normalizedEmail });

  if (user) {
    if (user.accountType !== ACCOUNT_TYPES.TENANT_USER) {
      throw new ApiError(409, 'Email belongs to a non-staff account type and cannot be added as tenant staff.');
    }

    const existingMembership = await TenantMembership.findOne({ userId: user._id, tenantId });
    if (existingMembership) {
      throw new ApiError(409, 'User is already a staff member of this tenant.');
    }
  } else {
    if (!password) {
      throw new ApiError(400, 'Password is required when creating a new staff user account.');
    }
    user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password,
      phone: phone || null,
      accountType: ACCOUNT_TYPES.TENANT_USER,
      status: USER_STATUS.ACTIVE,
    });
  }

  const membership = await TenantMembership.create({
    userId: user._id,
    tenantId,
    roleId: role._id,
    membershipStatus: MEMBERSHIP_STATUS.ACTIVE,
  });

  if (branches.length > 0) {
    await BranchAssignment.insertMany(
      branches.map((branch) => ({
        membershipId: membership._id,
        propertyId: branch._id,
        status: ENTITY_STATUS.ACTIVE,
      }))
    );
  }

  return getFormattedStaffMember(membership._id, tenantId);
}

export async function getStaffById({ membershipId, tenantId }) {
  if (!isValidObjectId(membershipId)) {
    throw new ApiError(400, 'Invalid staff membership ID format.');
  }

  return getFormattedStaffMember(membershipId, tenantId);
}

export async function updateStaff({
  membershipId,
  tenantId,
  payload,
  callerUser,
  callerPermissions,
}) {
  if (!isValidObjectId(membershipId)) {
    throw new ApiError(400, 'Invalid staff membership ID format.');
  }

  const membership = await TenantMembership.findOne({ _id: membershipId, tenantId }).populate('roleId');
  if (!membership) {
    throw new ApiError(404, 'Staff member not found in this tenant.');
  }

  if (
    membership.roleId?.code === SYSTEM_ROLE_CODES.TENANT_OWNER &&
    callerUser.accountType !== ACCOUNT_TYPES.SUPER_ADMIN &&
    payload.roleId &&
    payload.roleId.toString() !== membership.roleId._id.toString()
  ) {
    throw new ApiError(403, 'Cannot change the role of a TENANT_OWNER.');
  }

  if (payload.roleId) {
    const newRole = await validateStaffRoleAssignment({
      roleId: payload.roleId,
      tenantId,
      callerUser,
      callerPermissions,
    });
    membership.roleId = newRole._id;
    await membership.save();
  }

  if (payload.name !== undefined || payload.phone !== undefined) {
    const user = await User.findById(membership.userId);
    if (user) {
      if (payload.name !== undefined) user.name = payload.name.trim();
      if (payload.phone !== undefined) user.phone = payload.phone;
      await user.save();
    }
  }

  return getFormattedStaffMember(membership._id, tenantId);
}

export async function updateStaffStatus({ membershipId, tenantId, status, callerMembership }) {
  if (!isValidObjectId(membershipId)) {
    throw new ApiError(400, 'Invalid staff membership ID format.');
  }

  const membership = await TenantMembership.findOne({ _id: membershipId, tenantId }).populate('roleId');
  if (!membership) {
    throw new ApiError(404, 'Staff member not found in this tenant.');
  }

  if (callerMembership && membership._id.toString() === callerMembership._id.toString()) {
    throw new ApiError(400, 'You cannot change your own membership status.');
  }

  if (membership.roleId?.code === SYSTEM_ROLE_CODES.TENANT_OWNER) {
    throw new ApiError(403, 'Cannot deactivate or suspend TENANT_OWNER via staff status endpoint.');
  }

  membership.membershipStatus = status.toUpperCase();
  await membership.save();

  return getFormattedStaffMember(membership._id, tenantId);
}

export async function assignBranchesToStaff({ membershipId, tenantId, propertyIds }) {
  if (!isValidObjectId(membershipId)) {
    throw new ApiError(400, 'Invalid staff membership ID format.');
  }

  const membership = await TenantMembership.findOne({ _id: membershipId, tenantId });
  if (!membership) {
    throw new ApiError(404, 'Staff member not found in this tenant.');
  }

  const branches = await validateTenantBranches(propertyIds, tenantId);
  if (branches.length === 0) {
    throw new ApiError(400, 'At least one branch/property ID is required.');
  }

  const assignments = [];
  for (const branch of branches) {
    const existing = await BranchAssignment.findOne({
      membershipId: membership._id,
      propertyId: branch._id,
    });

    if (existing) {
      if (existing.status === ENTITY_STATUS.ACTIVE) {
        throw new ApiError(409, `Staff member is already assigned to branch '${branch.name}'.`);
      }
      existing.status = ENTITY_STATUS.ACTIVE;
      existing.assignedAt = new Date();
      await existing.save();
      assignments.push(existing);
    } else {
      const created = await BranchAssignment.create({
        membershipId: membership._id,
        propertyId: branch._id,
        status: ENTITY_STATUS.ACTIVE,
      });
      assignments.push(created);
    }
  }

  return getStaffBranchAssignments({ membershipId: membership._id, tenantId });
}

export async function getStaffBranchAssignments({ membershipId, tenantId }) {
  if (!isValidObjectId(membershipId)) {
    throw new ApiError(400, 'Invalid staff membership ID format.');
  }

  const membership = await TenantMembership.findOne({ _id: membershipId, tenantId }).lean();
  if (!membership) {
    throw new ApiError(404, 'Staff member not found in this tenant.');
  }

  const assignments = await BranchAssignment.find({ membershipId: membership._id })
    .populate({ path: 'propertyId', select: 'name code city status tenantId' })
    .sort({ assignedAt: -1 })
    .lean();

  return { membershipId: membership._id, assignments };
}

export async function removeStaffBranchAssignment({ membershipId, assignmentId, tenantId }) {
  if (!isValidObjectId(membershipId) || !isValidObjectId(assignmentId)) {
    throw new ApiError(400, 'Invalid membership or assignment ID format.');
  }

  const membership = await TenantMembership.findOne({ _id: membershipId, tenantId }).lean();
  if (!membership) {
    throw new ApiError(404, 'Staff member not found in this tenant.');
  }

  const deleted = await BranchAssignment.findOneAndDelete({
    _id: assignmentId,
    membershipId: membership._id,
  });

  if (!deleted) {
    throw new ApiError(404, 'Branch assignment not found for this staff member.');
  }
}
