import mongoose from 'mongoose';
import {
  Booking,
  BookingRoom,
  MaintenanceRequest,
  Room,
  RoomCategory,
} from '../models/index.js';
import { ApiError } from '../utils/apiError.js';
import {
  ACTIVE_BOOKING_INVENTORY_STATUSES,
  BOOKING_STATUS,
  ENTITY_STATUS,
  MAINTENANCE_STATUS,
  ROOM_STATUS,
} from '../utils/constants.js';
import {
  assertPropertyAccess,
  getAccessibleBranchFilter,
  isValidObjectId,
  parsePagination,
} from '../utils/rbacHelpers.js';
import { sessionOpts, withTransaction } from '../utils/transactionHelper.js';
import { emitToProperty } from '../realtime/socket.js';
import { assertQuotaAvailable } from './subscriptionQuota.service.js';

export async function createRoom({ tenantId, propertyId, payload }) {
  if (!isValidObjectId(payload.categoryId)) {
    throw new ApiError(400, 'Invalid categoryId format.');
  }

  const category = await RoomCategory.findOne({
    _id: payload.categoryId,
    tenantId,
    propertyId,
    status: ENTITY_STATUS.ACTIVE,
  }).lean();

  if (!category) {
    throw new ApiError(404, 'Active room category not found in this branch.');
  }

  const normalizedRoomNumber = payload.roomNumber.trim();

  const room = await withTransaction(async (session) => {
    await assertQuotaAvailable({ tenantId, resourceType: 'room', session });

    const duplicate = await Room.findOne({
      propertyId,
      roomNumber: normalizedRoomNumber,
      isDeleted: false,
    }).session(session);

    if (duplicate) {
      throw new ApiError(409, `Room '${normalizedRoomNumber}' already exists in this branch.`);
    }

    const requestedStatus = payload.status ? payload.status.toUpperCase() : ROOM_STATUS.AVAILABLE;
    if ([ROOM_STATUS.OCCUPIED, ROOM_STATUS.RESERVED].includes(requestedStatus)) {
      throw new ApiError(400, `Cannot create room with initial status '${requestedStatus}'.`);
    }

    const [created] = await Room.create(
      [
        {
          tenantId,
          propertyId,
          categoryId: category._id,
          roomNumber: normalizedRoomNumber,
          floor: payload.floor?.trim() || '1',
          status: requestedStatus,
          priceOverride: payload.priceOverride ?? null,
          description: payload.description?.trim() || '',
          isDeleted: false,
        },
      ],
      sessionOpts(session)
    );

    return created;
  });

  return { room: room.toJSON() };
}

export async function listRooms({ tenantId, callerUser, callerRole, membership, query }) {
  const { page, limit, skip } = parsePagination(query);
  const filter = { tenantId, isDeleted: false };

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

  if (query.categoryId) {
    if (!isValidObjectId(query.categoryId)) {
      throw new ApiError(400, 'Invalid categoryId filter.');
    }
    filter.categoryId = query.categoryId;
  }

  if (query.status) {
    filter.status = query.status.toUpperCase();
  }

  if (query.floor) {
    filter.floor = query.floor.trim();
  }

  const [rawRooms, total] = await Promise.all([
    Room.find(filter)
      .populate({ path: 'categoryId', select: 'name basePrice maxOccupancy bedConfiguration' })
      .sort({ roomNumber: 1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Room.countDocuments(filter),
  ]);

  let bookingsByRoomId = new Map();
  if (rawRooms.length > 0) {
    const links = await BookingRoom.find({
      roomId: { $in: rawRooms.map((r) => r._id) },
    })
      .populate({
        path: 'bookingId',
        match: { bookingStatus: { $in: ACTIVE_BOOKING_INVENTORY_STATUSES } },
        select: 'bookingNumber checkIn checkOut bookingStatus guestId',
        populate: { path: 'guestId', select: 'name' },
      })
      .lean();

    for (const link of links) {
      if (!link.bookingId) continue;
      const roomKey = link.roomId.toString();
      if (!bookingsByRoomId.has(roomKey)) bookingsByRoomId.set(roomKey, []);
      bookingsByRoomId.get(roomKey).push({
        bookingId: link.bookingId._id,
        bookingNumber: link.bookingId.bookingNumber,
        checkIn: link.bookingId.checkIn,
        checkOut: link.bookingId.checkOut,
        bookingStatus: link.bookingId.bookingStatus,
        guestName: link.bookingId.guestId?.name || 'Guest',
      });
    }
  }

  const todayStr = new Date().toISOString().slice(0, 10);
  const rooms = rawRooms.map((rm) => {
    const activeBookings = (bookingsByRoomId.get(rm._id.toString()) || []).sort(
      (a, b) => new Date(a.checkIn) - new Date(b.checkIn)
    );
    const isBookedToday = activeBookings.some((b) => {
      const ci = new Date(b.checkIn).toISOString().slice(0, 10);
      const co = new Date(b.checkOut).toISOString().slice(0, 10);
      return ci <= todayStr && co > todayStr;
    });
    const isBlockedStatus = [ROOM_STATUS.OCCUPIED, ROOM_STATUS.MAINTENANCE, ROOM_STATUS.BLOCKED].includes(rm.status);
    return {
      ...rm,
      activeBookings,
      isBookedToday,
      isAvailableToday: !isBookedToday && !isBlockedStatus,
    };
  });

  return {
    rooms,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
}

export async function getRoomById({ roomId, tenantId, callerUser, callerRole, membership }) {
  if (!isValidObjectId(roomId)) {
    throw new ApiError(400, 'Invalid room ID format.');
  }

  const room = await Room.findOne({ _id: roomId, tenantId, isDeleted: false })
    .populate({ path: 'categoryId', select: 'name basePrice maxOccupancy bedConfiguration amenities' })
    .lean();

  if (!room) {
    throw new ApiError(404, 'Room not found.');
  }

  await assertPropertyAccess({
    propertyId: room.propertyId,
    tenantId,
    callerUser,
    callerRole,
    membership,
  });

  return { room };
}

export async function updateRoom({ roomId, tenantId, payload, callerUser, callerRole, membership }) {
  if (!isValidObjectId(roomId)) {
    throw new ApiError(400, 'Invalid room ID format.');
  }

  const room = await Room.findOne({ _id: roomId, tenantId, isDeleted: false });
  if (!room) {
    throw new ApiError(404, 'Room not found.');
  }

  await assertPropertyAccess({
    propertyId: room.propertyId,
    tenantId,
    callerUser,
    callerRole,
    membership,
  });

  if (payload.categoryId) {
    if (!isValidObjectId(payload.categoryId)) {
      throw new ApiError(400, 'Invalid categoryId format.');
    }
    const category = await RoomCategory.findOne({
      _id: payload.categoryId,
      tenantId,
      propertyId: room.propertyId,
      status: ENTITY_STATUS.ACTIVE,
    }).lean();
    if (!category) {
      throw new ApiError(404, 'Target room category not found in this branch.');
    }
    room.categoryId = category._id;
  }

  if (payload.roomNumber !== undefined) {
    const normalized = payload.roomNumber.trim();
    if (normalized !== room.roomNumber) {
      const duplicate = await Room.findOne({
        propertyId: room.propertyId,
        roomNumber: normalized,
        isDeleted: false,
        _id: { $ne: room._id },
      }).lean();
      if (duplicate) {
        throw new ApiError(409, `Room '${normalized}' already exists in this branch.`);
      }
      room.roomNumber = normalized;
    }
  }

  if (payload.floor !== undefined) room.floor = payload.floor.trim();
  if (payload.priceOverride !== undefined) room.priceOverride = payload.priceOverride;
  if (payload.description !== undefined) room.description = payload.description.trim();

  await room.save();
  emitToProperty(
    { tenantId: room.tenantId, propertyId: room.propertyId },
    'room:updated',
    { roomId: room._id, status: room.status }
  );
  return { room: room.toJSON() };
}

const ALLOWED_MANUAL_ROOM_TRANSITIONS = Object.freeze({
  [ROOM_STATUS.AVAILABLE]: new Set([ROOM_STATUS.CLEANING, ROOM_STATUS.MAINTENANCE, ROOM_STATUS.BLOCKED]),
  [ROOM_STATUS.RESERVED]: new Set([ROOM_STATUS.CLEANING, ROOM_STATUS.MAINTENANCE, ROOM_STATUS.BLOCKED, ROOM_STATUS.AVAILABLE]),
  [ROOM_STATUS.CLEANING]: new Set([ROOM_STATUS.MAINTENANCE, ROOM_STATUS.BLOCKED]),
  [ROOM_STATUS.MAINTENANCE]: new Set([ROOM_STATUS.AVAILABLE, ROOM_STATUS.CLEANING, ROOM_STATUS.BLOCKED]),
  [ROOM_STATUS.BLOCKED]: new Set([ROOM_STATUS.AVAILABLE, ROOM_STATUS.CLEANING, ROOM_STATUS.MAINTENANCE]),
});

/**
 * Synchronizes Room.status between AVAILABLE and RESERVED based on active CONFIRMED bookings.
 * Leaves OCCUPIED, CLEANING, MAINTENANCE, and BLOCKED rooms untouched.
 */
export async function syncRoomReservationState(roomIds = [], session = null) {
  const uniqueIds = [...new Set((roomIds || []).filter(Boolean).map(String))];
  if (uniqueIds.length === 0) return;

  const rooms = await Room.find({
    _id: { $in: uniqueIds },
    isDeleted: false,
    status: { $in: [ROOM_STATUS.AVAILABLE, ROOM_STATUS.RESERVED] },
  }).session(session);

  if (rooms.length === 0) return;

  const links = await BookingRoom.find({ roomId: { $in: uniqueIds } })
    .select('roomId bookingId')
    .session(session)
    .lean();

  const confirmedRoomSet = new Set();
  if (links.length > 0) {
    const bookingIds = [...new Set(links.map((l) => l.bookingId.toString()))];
    const confirmedBookings = await Booking.find({
      _id: { $in: bookingIds },
      bookingStatus: BOOKING_STATUS.CONFIRMED,
    })
      .select('_id')
      .session(session)
      .lean();

    const confirmedBookingSet = new Set(confirmedBookings.map((b) => b._id.toString()));
    for (const link of links) {
      if (confirmedBookingSet.has(link.bookingId.toString())) {
        confirmedRoomSet.add(link.roomId.toString());
      }
    }
  }

  for (const room of rooms) {
    const hasConfirmed = confirmedRoomSet.has(room._id.toString());
    if (hasConfirmed && room.status === ROOM_STATUS.AVAILABLE) {
      room.status = ROOM_STATUS.RESERVED;
      await room.save(sessionOpts(session));
    } else if (!hasConfirmed && room.status === ROOM_STATUS.RESERVED) {
      room.status = ROOM_STATUS.AVAILABLE;
      await room.save(sessionOpts(session));
    }
  }
}

export async function updateRoomStatus({
  roomId,
  tenantId,
  status,
  callerUser,
  callerRole,
  membership,
}) {
  if (!isValidObjectId(roomId)) {
    throw new ApiError(400, 'Invalid room ID format.');
  }

  const room = await Room.findOne({ _id: roomId, tenantId, isDeleted: false });
  if (!room) {
    throw new ApiError(404, 'Room not found.');
  }

  await assertPropertyAccess({
    propertyId: room.propertyId,
    tenantId,
    callerUser,
    callerRole,
    membership,
  });

  const nextStatus = status.toUpperCase();
  if (!Object.values(ROOM_STATUS).includes(nextStatus)) {
    throw new ApiError(400, `Invalid room status '${nextStatus}'.`);
  }

  if (room.status === nextStatus) {
    return { room: room.toJSON() };
  }

  if (nextStatus === ROOM_STATUS.OCCUPIED) {
    throw new ApiError(400, 'Room status OCCUPIED can only be set through Front Desk check-in.');
  }

  if (nextStatus === ROOM_STATUS.RESERVED) {
    throw new ApiError(400, 'Room status RESERVED is managed automatically by confirmed bookings.');
  }

  if (room.status === ROOM_STATUS.OCCUPIED) {
    throw new ApiError(400, 'Cannot manually change status of an OCCUPIED room. Complete Front Desk check-out first.');
  }

  if (room.status === ROOM_STATUS.CLEANING && nextStatus === ROOM_STATUS.AVAILABLE) {
    throw new ApiError(400, 'Rooms in CLEANING must pass housekeeping inspection before becoming AVAILABLE.');
  }

  const allowedSet = ALLOWED_MANUAL_ROOM_TRANSITIONS[room.status];
  if (!allowedSet || !allowedSet.has(nextStatus)) {
    throw new ApiError(
      400,
      `Invalid room status transition from '${room.status}' to '${nextStatus}'.`
    );
  }

  if (room.status === ROOM_STATUS.MAINTENANCE && nextStatus === ROOM_STATUS.AVAILABLE) {
    const openMaintenanceCount = await MaintenanceRequest.countDocuments({
      roomId: room._id,
      status: {
        $in: [
          MAINTENANCE_STATUS.OPEN,
          MAINTENANCE_STATUS.ASSIGNED,
          MAINTENANCE_STATUS.IN_PROGRESS,
        ],
      },
      markRoomUnderMaintenance: true,
    });
    if (openMaintenanceCount > 0) {
      throw new ApiError(
        400,
        'Cannot mark room AVAILABLE while an active maintenance request is still open.'
      );
    }
  }

  if (room.status === ROOM_STATUS.RESERVED && nextStatus === ROOM_STATUS.AVAILABLE) {
    const linked = await BookingRoom.find({ roomId: room._id }).select('bookingId').lean();
    if (linked.length > 0) {
      const confirmedCount = await Booking.countDocuments({
        _id: { $in: linked.map((l) => l.bookingId) },
        bookingStatus: BOOKING_STATUS.CONFIRMED,
      });
      if (confirmedCount > 0) {
        throw new ApiError(
          400,
          'Cannot mark room AVAILABLE manually while an active CONFIRMED booking exists for this room.'
        );
      }
    }
  }

  room.status = nextStatus;
  await room.save();

  if (nextStatus === ROOM_STATUS.AVAILABLE) {
    await syncRoomReservationState([room._id]);
    const refreshed = await Room.findById(room._id);
    emitToProperty(
      { tenantId: refreshed.tenantId, propertyId: refreshed.propertyId },
      'room:updated',
      { roomId: refreshed._id, status: refreshed.status }
    );
    return { room: refreshed.toJSON() };
  }

  emitToProperty(
    { tenantId: room.tenantId, propertyId: room.propertyId },
    'room:updated',
    { roomId: room._id, status: room.status }
  );
  return { room: room.toJSON() };
}

export async function deleteRoom({ roomId, tenantId, callerUser, callerRole, membership }) {
  if (!isValidObjectId(roomId)) {
    throw new ApiError(400, 'Invalid room ID format.');
  }

  const room = await Room.findOne({ _id: roomId, tenantId, isDeleted: false });
  if (!room) {
    throw new ApiError(404, 'Room not found.');
  }

  await assertPropertyAccess({
    propertyId: room.propertyId,
    tenantId,
    callerUser,
    callerRole,
    membership,
  });

  const BookingRoomModel = mongoose.models.BookingRoom;
  const BookingModel = mongoose.models.Booking;
  if (BookingRoomModel && BookingModel) {
    const linked = await BookingRoomModel.find({ roomId: room._id }).select('bookingId').lean();
    if (linked.length > 0) {
      const activeCount = await BookingModel.countDocuments({
        _id: { $in: linked.map((l) => l.bookingId) },
        bookingStatus: { $in: ACTIVE_BOOKING_INVENTORY_STATUSES },
      });
      if (activeCount > 0) {
        throw new ApiError(409, 'Cannot delete room with active bookings.');
      }
    }
  }

  room.isDeleted = true;
  room.status = ROOM_STATUS.BLOCKED;
  await room.save();
}
