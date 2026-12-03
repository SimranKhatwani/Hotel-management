import { BranchAssignment, Property } from '../../models/index.js';
import { ApiError } from '../../utils/apiError.js';
import { ACCOUNT_TYPES, ENTITY_STATUS, SYSTEM_ROLE_CODES } from '../../utils/constants.js';
import { parsePagination } from '../../utils/rbacHelpers.js';

export async function createBranch({ tenantId, name, code, city }) {
  const normalizedCode = code.trim().toUpperCase();
  const existing = await Property.findOne({ tenantId, code: normalizedCode });
  if (existing) {
    throw new ApiError(409, `Branch with code '${normalizedCode}' already exists for this tenant.`);
  }

  const branch = await Property.create({
    tenantId,
    name: name.trim(),
    code: normalizedCode,
    city: city?.trim() || null,
    status: ENTITY_STATUS.ACTIVE,
  });

  return branch.toJSON();
}

export async function listAccessibleBranches({ tenantId, callerUser, callerRole, membership, query }) {
  const { page, limit, skip } = parsePagination(query);
  const filter = { tenantId };

  if (
    callerUser.accountType !== ACCOUNT_TYPES.SUPER_ADMIN &&
    callerRole?.code !== SYSTEM_ROLE_CODES.TENANT_OWNER
  ) {
    const assignments = await BranchAssignment.find({
      membershipId: membership._id,
      status: ENTITY_STATUS.ACTIVE,
    }).lean();
    const assignedBranchIds = assignments.map((a) => a.propertyId);
    filter._id = { $in: assignedBranchIds };
  }

  const [branches, total] = await Promise.all([
    Property.find(filter).sort({ createdAt: 1 }).skip(skip).limit(limit).lean(),
    Property.countDocuments(filter),
  ]);

  return {
    branches,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
}

export async function updateBranch(branch, { name, city, status }) {
  if (name !== undefined) branch.name = name.trim();
  if (city !== undefined) branch.city = city?.trim() || null;
  if (status !== undefined) branch.status = status.toUpperCase();
  await branch.save();
  return branch.toJSON();
}
