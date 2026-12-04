import { BranchAssignment, Property } from '../../models/index.js';
import { ApiError } from '../../utils/apiError.js';
import { ACCOUNT_TYPES, ENTITY_STATUS, SYSTEM_ROLE_CODES } from '../../utils/constants.js';
import { parsePagination } from '../../utils/rbacHelpers.js';
import { sessionOpts, withTransaction } from '../../utils/transactionHelper.js';
import { recordAuditLog } from '../auditLogs/audit.service.js';
import { assertQuotaAvailable } from '../subscriptions/subscriptionQuota.service.js';

export async function createBranch({ tenantId, name, code, city }) {
  const normalizedCode = code.trim().toUpperCase();

  const branch = await withTransaction(async (session) => {
    await assertQuotaAvailable({ tenantId, resourceType: 'branch', session });

    const existing = await Property.findOne({ tenantId, code: normalizedCode }).session(session);
    if (existing) {
      throw new ApiError(409, `Branch with code '${normalizedCode}' already exists for this tenant.`);
    }

    const [created] = await Property.create(
      [
        {
          tenantId,
          name: name.trim(),
          code: normalizedCode,
          city: city?.trim() || null,
          status: ENTITY_STATUS.ACTIVE,
        },
      ],
      sessionOpts(session)
    );

    await recordAuditLog(
      {
        tenantId,
        propertyId: created._id,
        action: 'BRANCH_CREATED',
        entityType: 'Property',
        entityId: created._id,
        metadata: { name: created.name, code: created.code },
      },
      session
    );

    return created;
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

export async function updateBranch(branch, { name, city, status }, callerPermissions = null) {
  if (status !== undefined) {
    if (!callerPermissions || !callerPermissions.has('branch.delete')) {
      throw new ApiError(403, 'Access denied: branch.delete permission is required to change branch status.');
    }
    branch.status = status.toUpperCase();
    if (branch.status !== ENTITY_STATUS.ACTIVE) {
      branch.isPublished = false;
    }
  }
  if (name !== undefined) branch.name = name.trim();
  if (city !== undefined) branch.city = city?.trim() || null;
  await branch.save();
  return branch.toJSON();
}
