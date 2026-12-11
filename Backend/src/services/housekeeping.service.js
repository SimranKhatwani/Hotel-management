import {
  HousekeepingTask,
  Room,
} from '../models/index.js';
import { ApiError } from '../utils/apiError.js';
import {
  HOUSEKEEPING_STATUS,
  ROOM_STATUS,
} from '../utils/constants.js';
import {
  assertPropertyAccess,
  assertValidBranchStaff,
  getAccessibleBranchFilter,
  isValidObjectId,
  parsePagination,
} from '../utils/rbacHelpers.js';
import { createNotification } from './notification.service.js';
import { emitToProperty } from '../realtime/socket.js';
import { syncRoomReservationState } from './room.service.js';

export async function createHousekeepingTask({ tenantId, propertyId, payload }) {
  if (!isValidObjectId(payload.roomId)) throw new ApiError(400, 'Invalid roomId format.');

  const room = await Room.findOne({
    _id: payload.roomId,
    tenantId,
    propertyId,
    isDeleted: false,
  }).lean();
  if (!room) throw new ApiError(404, 'Room not found in this branch.');

  await assertValidBranchStaff(payload.staffId, tenantId, propertyId);

  const task = await HousekeepingTask.create({
    tenantId,
    propertyId,
    roomId: room._id,
    staffId: payload.staffId || null,
    taskType: payload.taskType?.trim() || 'CLEANING',
    description: payload.description?.trim() || '',
    status: payload.staffId ? HOUSEKEEPING_STATUS.ASSIGNED : HOUSEKEEPING_STATUS.PENDING,
    assignedAt: payload.staffId ? new Date() : null,
  });

  await createNotification({
    tenantId,
    propertyId,
    eventType: 'HOUSEKEEPING_TASK',
    title: `Housekeeping Task for Room ${room.roomNumber}`,
    message: `Task (${task.taskType}) created for room ${room.roomNumber}.`,
    entityType: 'HousekeepingTask',
    entityId: task._id,
  });

  return { task: task.toJSON() };
}

export async function listHousekeepingTasks({ tenantId, callerUser, callerRole, membership, query }) {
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
  if (query.roomId) {
    if (!isValidObjectId(query.roomId)) throw new ApiError(400, 'Invalid roomId filter.');
    filter.roomId = query.roomId;
  }

  const [tasks, total] = await Promise.all([
    HousekeepingTask.find(filter)
      .populate({ path: 'roomId', select: 'roomNumber floor status' })
      .populate({ path: 'staffId', populate: { path: 'userId', select: 'name email' } })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    HousekeepingTask.countDocuments(filter),
  ]);

  return {
    tasks,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
  };
}

export async function getHousekeepingTaskById({
  taskId,
  tenantId,
  callerUser,
  callerRole,
  membership,
}) {
  if (!isValidObjectId(taskId)) throw new ApiError(400, 'Invalid task ID format.');

  const task = await HousekeepingTask.findOne({ _id: taskId, tenantId })
    .populate({ path: 'roomId', select: 'roomNumber floor status' })
    .populate({ path: 'staffId', populate: { path: 'userId', select: 'name email' } })
    .lean();
  if (!task) throw new ApiError(404, 'Housekeeping task not found.');

  await assertPropertyAccess({
    propertyId: task.propertyId,
    tenantId,
    callerUser,
    callerRole,
    membership,
  });

  return { task };
}

export async function updateHousekeepingTask({
  taskId,
  tenantId,
  payload,
  callerUser,
  callerRole,
  membership,
}) {
  if (!isValidObjectId(taskId)) throw new ApiError(400, 'Invalid task ID format.');

  const task = await HousekeepingTask.findOne({ _id: taskId, tenantId });
  if (!task) throw new ApiError(404, 'Housekeeping task not found.');

  await assertPropertyAccess({
    propertyId: task.propertyId,
    tenantId,
    callerUser,
    callerRole,
    membership,
  });

  if (payload.staffId !== undefined) {
    await assertValidBranchStaff(payload.staffId, tenantId, task.propertyId);
    task.staffId = payload.staffId || null;
    if (payload.staffId && task.status === HOUSEKEEPING_STATUS.PENDING) {
      task.status = HOUSEKEEPING_STATUS.ASSIGNED;
      task.assignedAt = new Date();
    }
  }
  if (payload.taskType !== undefined) task.taskType = payload.taskType.trim();
  if (payload.description !== undefined) task.description = payload.description.trim();

  await task.save();
  emitToProperty(
    { tenantId: task.tenantId, propertyId: task.propertyId },
    'housekeeping:updated',
    { taskId: task._id, status: task.status }
  );
  return { task: task.toJSON() };
}

export async function updateHousekeepingTaskStatus({
  taskId,
  tenantId,
  status,
  inspectionPassed = false,
  callerUser,
  callerRole,
  membership,
}) {
  if (!isValidObjectId(taskId)) throw new ApiError(400, 'Invalid task ID format.');

  const task = await HousekeepingTask.findOne({ _id: taskId, tenantId });
  if (!task) throw new ApiError(404, 'Housekeeping task not found.');

  await assertPropertyAccess({
    propertyId: task.propertyId,
    tenantId,
    callerUser,
    callerRole,
    membership,
  });

  const requestedStatus = status.toUpperCase();

  // Do not make a room AVAILABLE before required inspection is complete
  if (requestedStatus === HOUSEKEEPING_STATUS.COMPLETED && !inspectionPassed) {
    task.status = HOUSEKEEPING_STATUS.INSPECTION_REQUIRED;
    await task.save();
    emitToProperty(
      { tenantId: task.tenantId, propertyId: task.propertyId },
      'housekeeping:updated',
      { taskId: task._id, status: task.status }
    );
    return {
      task: task.toJSON(),
      roomUpdatedToAvailable: false,
      note: 'Cleaning finished; room remains in CLEANING until inspectionPassed=true.',
    };
  }

  task.status = requestedStatus;
  if (requestedStatus === HOUSEKEEPING_STATUS.ASSIGNED && !task.assignedAt) {
    task.assignedAt = new Date();
  }

  let roomUpdatedToAvailable = false;
  if (requestedStatus === HOUSEKEEPING_STATUS.COMPLETED && inspectionPassed) {
    task.inspectionPassed = true;
    task.inspectedBy = callerUser._id;
    task.completedAt = new Date();

    const room = await Room.findById(task.roomId);
    if (room && room.status === ROOM_STATUS.CLEANING) {
      room.status = ROOM_STATUS.AVAILABLE;
      await room.save();
      await syncRoomReservationState([room._id]);
      roomUpdatedToAvailable = true;
    }
  }

  await task.save();
  emitToProperty(
    { tenantId: task.tenantId, propertyId: task.propertyId },
    'housekeeping:updated',
    { taskId: task._id, status: task.status, roomUpdatedToAvailable }
  );
  if (roomUpdatedToAvailable) {
    emitToProperty(
      { tenantId: task.tenantId, propertyId: task.propertyId },
      'room:updated',
      { roomId: task.roomId, status: ROOM_STATUS.AVAILABLE }
    );
  }
  return { task: task.toJSON(), roomUpdatedToAvailable };
}
