import {
  BranchAssignment,
  MaintenanceRequest,
  Room,
  TenantMembership,
} from '../../models/index.js';
import { ApiError } from '../../utils/apiError.js';
import {
  ENTITY_STATUS,
  MAINTENANCE_PRIORITY,
  MAINTENANCE_STATUS,
  MEMBERSHIP_STATUS,
  ROOM_STATUS,
  SYSTEM_ROLE_CODES,
} from '../../utils/constants.js';
import {
  assertPropertyAccess,
  getAccessibleBranchFilter,
  isValidObjectId,
  parsePagination,
} from '../../utils/rbacHelpers.js';
import { createNotification } from '../notifications/notification.service.js';

async function validateBranchStaff(staffId, tenantId, propertyId) {
  if (!staffId) return null;
  if (!isValidObjectId(staffId)) throw new ApiError(400, 'Invalid staffId format.');

  const membership = await TenantMembership.findOne({
    _id: staffId,
    tenantId,
    membershipStatus: MEMBERSHIP_STATUS.ACTIVE,
  })
    .populate('roleId')
    .lean();

  if (!membership) throw new ApiError(404, 'Active staff membership not found in this tenant.');

  if (membership.roleId?.code !== SYSTEM_ROLE_CODES.TENANT_OWNER) {
    const assign = await BranchAssignment.findOne({
      membershipId: membership._id,
      propertyId,
      status: ENTITY_STATUS.ACTIVE,
    }).lean();
    if (!assign) throw new ApiError(403, 'Target staff member is not assigned to this branch.');
  }

  return membership;
}

export async function createMaintenanceRequest({ tenantId, propertyId, payload }) {
  if (!isValidObjectId(payload.roomId)) throw new ApiError(400, 'Invalid roomId format.');

  const room = await Room.findOne({
    _id: payload.roomId,
    tenantId,
    propertyId,
    isDeleted: false,
  });
  if (!room) throw new ApiError(404, 'Room not found in this branch.');

  await validateBranchStaff(payload.staffId, tenantId, propertyId);

  const markRoomUnderMaintenance = payload.markRoomUnderMaintenance !== false;
  const request = await MaintenanceRequest.create({
    tenantId,
    propertyId,
    roomId: room._id,
    staffId: payload.staffId || null,
    issue: payload.issue.trim(),
    description: payload.description?.trim() || '',
    priority: (payload.priority || MAINTENANCE_PRIORITY.MEDIUM).toUpperCase(),
    status: payload.staffId ? MAINTENANCE_STATUS.ASSIGNED : MAINTENANCE_STATUS.OPEN,
    markRoomUnderMaintenance,
  });

  if (markRoomUnderMaintenance && room.status !== ROOM_STATUS.OCCUPIED) {
    room.status = ROOM_STATUS.MAINTENANCE;
    await room.save();
  }

  await createNotification({
    tenantId,
    propertyId,
    eventType: 'MAINTENANCE_REQUEST',
    title: `Maintenance Issue: Room ${room.roomNumber}`,
    message: `${request.issue} (Priority: ${request.priority})`,
    entityType: 'MaintenanceRequest',
    entityId: request._id,
  });

  return { maintenanceRequest: request.toJSON() };
}

export async function listMaintenanceRequests({
  tenantId,
  callerUser,
  callerRole,
  membership,
  query,
}) {
  const { page, limit, skip } = parsePagination(query);
  const filter = { tenantId };

  const branchFilter = await getAccessibleBranchFilter({
    tenantId,
    callerUser,
    callerRole,
    membership,
    requestedPropertyId: query.propertyId || null,
  });
  if (branchFilter !== null) filter.propertyId = branchFilter;
  if (query.status) filter.status = query.status.toUpperCase();
  if (query.priority) filter.priority = query.priority.toUpperCase();

  const [requests, total] = await Promise.all([
    MaintenanceRequest.find(filter)
      .populate({ path: 'roomId', select: 'roomNumber floor status' })
      .populate({ path: 'staffId', populate: { path: 'userId', select: 'name email' } })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    MaintenanceRequest.countDocuments(filter),
  ]);

  return {
    maintenanceRequests: requests,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
  };
}

export async function getMaintenanceById({
  requestId,
  tenantId,
  callerUser,
  callerRole,
  membership,
}) {
  if (!isValidObjectId(requestId)) throw new ApiError(400, 'Invalid maintenance request ID format.');

  const request = await MaintenanceRequest.findOne({ _id: requestId, tenantId })
    .populate({ path: 'roomId', select: 'roomNumber floor status' })
    .populate({ path: 'staffId', populate: { path: 'userId', select: 'name email' } })
    .lean();
  if (!request) throw new ApiError(404, 'Maintenance request not found.');

  await assertPropertyAccess({
    propertyId: request.propertyId,
    tenantId,
    callerUser,
    callerRole,
    membership,
  });

  return { maintenanceRequest: request };
}

export async function updateMaintenanceRequest({
  requestId,
  tenantId,
  payload,
  callerUser,
  callerRole,
  membership,
}) {
  if (!isValidObjectId(requestId)) throw new ApiError(400, 'Invalid maintenance request ID format.');

  const request = await MaintenanceRequest.findOne({ _id: requestId, tenantId });
  if (!request) throw new ApiError(404, 'Maintenance request not found.');

  await assertPropertyAccess({
    propertyId: request.propertyId,
    tenantId,
    callerUser,
    callerRole,
    membership,
  });

  if (payload.staffId !== undefined) {
    await validateBranchStaff(payload.staffId, tenantId, request.propertyId);
    request.staffId = payload.staffId || null;
    if (payload.staffId && request.status === MAINTENANCE_STATUS.OPEN) {
      request.status = MAINTENANCE_STATUS.ASSIGNED;
    }
  }
  if (payload.issue !== undefined) request.issue = payload.issue.trim();
  if (payload.description !== undefined) request.description = payload.description.trim();
  if (payload.priority !== undefined) request.priority = payload.priority.toUpperCase();

  await request.save();
  return { maintenanceRequest: request.toJSON() };
}

export async function updateMaintenanceStatus({
  requestId,
  tenantId,
  status,
  callerUser,
  callerRole,
  membership,
}) {
  if (!isValidObjectId(requestId)) throw new ApiError(400, 'Invalid maintenance request ID format.');

  const request = await MaintenanceRequest.findOne({ _id: requestId, tenantId });
  if (!request) throw new ApiError(404, 'Maintenance request not found.');

  await assertPropertyAccess({
    propertyId: request.propertyId,
    tenantId,
    callerUser,
    callerRole,
    membership,
  });

  const nextStatus = status.toUpperCase();
  request.status = nextStatus;

  let roomRestoredToAvailable = false;
  if (nextStatus === MAINTENANCE_STATUS.COMPLETED) {
    request.completedAt = new Date();
    const openOthers = await MaintenanceRequest.countDocuments({
      _id: { $ne: request._id },
      roomId: request.roomId,
      status: { $in: [MAINTENANCE_STATUS.OPEN, MAINTENANCE_STATUS.ASSIGNED, MAINTENANCE_STATUS.IN_PROGRESS] },
      markRoomUnderMaintenance: true,
    });
    if (openOthers === 0) {
      const room = await Room.findById(request.roomId);
      if (room && room.status === ROOM_STATUS.MAINTENANCE) {
        room.status = ROOM_STATUS.AVAILABLE;
        await room.save();
        roomRestoredToAvailable = true;
      }
    }
  }

  await request.save();
  return { maintenanceRequest: request.toJSON(), roomRestoredToAvailable };
}
