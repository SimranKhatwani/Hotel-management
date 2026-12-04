import { AuditLog } from '../../models/index.js';
import { getAccessibleBranchFilter, parsePagination } from '../../utils/rbacHelpers.js';
import { sessionOpts } from '../../utils/transactionHelper.js';

export async function recordAuditLog(
  { tenantId = null, propertyId = null, userId = null, action, entityType, entityId = null, metadata = {}, ipAddress = null },
  session = null
) {
  const [log] = await AuditLog.create(
    [
      {
        tenantId,
        propertyId,
        userId,
        action,
        entityType,
        entityId,
        metadata,
        ipAddress,
      },
    ],
    sessionOpts(session)
  );
  return log;
}

export async function listAuditLogs({ tenantId, callerUser, callerRole, membership, query }) {
  const { page, limit, skip } = parsePagination(query);
  const filter = {};

  if (tenantId) {
    filter.tenantId = tenantId;
    const branchFilter = await getAccessibleBranchFilter({
      tenantId,
      callerUser,
      callerRole,
      membership,
      requestedPropertyId: query.propertyId || null,
    });
    if (branchFilter !== null) {
      filter.propertyId = branchFilter;
    }
  }

  if (query.action) filter.action = query.action.trim();
  if (query.entityType) filter.entityType = query.entityType.trim();

  const [logs, total] = await Promise.all([
    AuditLog.find(filter)
      .populate({ path: 'userId', select: 'name email accountType' })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    AuditLog.countDocuments(filter),
  ]);

  return {
    logs,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
}
