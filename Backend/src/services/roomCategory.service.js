import mongoose from 'mongoose';
import { Booking, BookingRoom, Room, RoomCategory } from '../models/index.js';
import { ApiError } from '../utils/apiError.js';
import { ACTIVE_BOOKING_INVENTORY_STATUSES, ENTITY_STATUS, ROOM_STATUS } from '../utils/constants.js';
import {
  assertPropertyAccess,
  getAccessibleBranchFilter,
  isValidObjectId,
  parsePagination,
} from '../utils/rbacHelpers.js';
import { sessionOpts, withTransaction } from '../utils/transactionHelper.js';
import { assertQuotaAvailable } from './subscriptionQuota.service.js';

async function attachCategoryRoomCounts({ tenantId, propertyId = null, categories }) {
  if (!categories.length) return categories;
  const match = {
    tenantId: new mongoose.Types.ObjectId(tenantId),
    isDeleted: false,
    categoryId: { $in: categories.map((c) => new mongoose.Types.ObjectId(c._id)) },
  };
  if (propertyId) {
    match.propertyId = new mongoose.Types.ObjectId(propertyId);
  }
  const counts = await Room.aggregate([
    { $match: match },
    {
      $group: {
        _id: '$categoryId',
        totalRooms: { $sum: 1 },
        availableRooms: {
          $sum: { $cond: [{ $eq: ['$status', ROOM_STATUS.AVAILABLE] }, 1, 0] },
        },
      },
    },
  ]);
  const countMap = new Map(counts.map((c) => [c._id.toString(), c]));
  return categories.map((cat) => {
    const stats = countMap.get(cat._id.toString());
    return {
      ...cat,
      breakfastPrice: cat.breakfastPrice ?? 600,
      totalRooms: stats?.totalRooms || 0,
      availableRooms: stats?.availableRooms || 0,
    };
  });
}

async function syncCategoryRoomCount({ tenantId, propertyId, categoryId, targetCount, session }) {
  const desired = Math.max(0, Number.parseInt(targetCount, 10));
  if (Number.isNaN(desired)) return;

  const existingCategoryRooms = await Room.find({
    tenantId,
    propertyId,
    categoryId,
    isDeleted: false,
  })
    .sort({ roomNumber: 1, createdAt: 1 })
    .session(session);

  const currentCount = existingCategoryRooms.length;
  if (desired === currentCount) return;

  if (desired > currentCount) {
    const addCount = desired - currentCount;
    await assertQuotaAvailable({ tenantId, resourceType: 'room', increment: addCount, session });

    const allPropertyRooms = await Room.find({ propertyId, isDeleted: false })
      .select('roomNumber')
      .session(session)
      .lean();
    const usedNumbers = new Set(allPropertyRooms.map((r) => String(r.roomNumber).trim()));
    const numericValues = allPropertyRooms
      .map((r) => Number.parseInt(String(r.roomNumber), 10))
      .filter((n) => Number.isFinite(n) && n > 0);
    let candidateNum = numericValues.length ? Math.max(...numericValues) + 1 : 101;

    const toCreate = [];
    for (let i = 0; i < addCount; i += 1) {
      while (usedNumbers.has(String(candidateNum))) {
        candidateNum += 1;
      }
      const numStr = String(candidateNum);
      usedNumbers.add(numStr);
      const floorNum = Math.max(1, Math.floor(candidateNum / 100) || 1);
      toCreate.push({
        tenantId,
        propertyId,
        categoryId,
        roomNumber: numStr,
        floor: String(floorNum),
        status: ROOM_STATUS.AVAILABLE,
        description: '',
        isDeleted: false,
      });
      candidateNum += 1;
    }

    await Room.insertMany(toCreate, sessionOpts(session));
    return;
  }

  const removeCount = currentCount - desired;
  const activeBookings = await Booking.find({
    propertyId,
    bookingStatus: { $in: ACTIVE_BOOKING_INVENTORY_STATUSES },
  })
    .select('_id')
    .session(session)
    .lean();
  const activeBookingIds = activeBookings.map((b) => b._id);
  const protectedBookingRooms = activeBookingIds.length
    ? await BookingRoom.find({ bookingId: { $in: activeBookingIds } })
        .select('roomId')
        .session(session)
        .lean()
    : [];
  const protectedRoomIds = new Set(protectedBookingRooms.map((br) => br.roomId.toString()));

  const removable = [...existingCategoryRooms]
    .reverse()
    .filter(
      (room) =>
        ![ROOM_STATUS.OCCUPIED, ROOM_STATUS.RESERVED].includes(room.status) &&
        !protectedRoomIds.has(room._id.toString())
    );

  if (removable.length < removeCount) {
    throw new ApiError(
      409,
      `Cannot reduce room count to ${desired}: ${currentCount - removable.length} room(s) in this category are occupied or linked to active bookings.`
    );
  }

  const idsToRemove = removable.slice(0, removeCount).map((r) => r._id);
  await Room.updateMany(
    { _id: { $in: idsToRemove } },
    { $set: { isDeleted: true, status: ROOM_STATUS.BLOCKED } },
    sessionOpts(session)
  );
}

export async function createRoomCategory({ tenantId, propertyId, payload }) {
  const existing = await RoomCategory.findOne({
    propertyId,
    name: payload.name.trim(),
  });
  if (existing) {
    throw new ApiError(409, `Room category '${payload.name.trim()}' already exists for this branch.`);
  }

  const targetRooms = payload.totalRooms !== undefined ? Number(payload.totalRooms) : null;

  const createdCategory = await withTransaction(async (session) => {
    const [category] = await RoomCategory.create(
      [
        {
          tenantId,
          propertyId,
          name: payload.name.trim(),
          description: payload.description?.trim() || '',
          basePrice: payload.basePrice,
          breakfastPrice: payload.breakfastPrice !== undefined ? Number(payload.breakfastPrice) : 600,
          maxOccupancy: payload.maxOccupancy,
          bedConfiguration: payload.bedConfiguration?.trim() || '1 Queen Bed',
          amenities: payload.amenities || [],
          images: payload.images || [],
          status: payload.status ? payload.status.toUpperCase() : ENTITY_STATUS.ACTIVE,
        },
      ],
      sessionOpts(session)
    );

    if (targetRooms !== null && targetRooms > 0) {
      await syncCategoryRoomCount({
        tenantId,
        propertyId,
        categoryId: category._id,
        targetCount: targetRooms,
        session,
      });
    }

    return category;
  });

  const [enriched] = await attachCategoryRoomCounts({
    tenantId,
    propertyId,
    categories: [createdCategory.toJSON()],
  });
  return { category: enriched };
}

export async function listRoomCategories({ tenantId, callerUser, callerRole, membership, query }) {
  const { page, limit, skip } = parsePagination(query);
  const filter = { tenantId };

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

  if (query.status) {
    filter.status = query.status.toUpperCase();
  }

  const [rawCategories, total] = await Promise.all([
    RoomCategory.find(filter).sort({ basePrice: 1, name: 1 }).skip(skip).limit(limit).lean(),
    RoomCategory.countDocuments(filter),
  ]);

  const categories = await attachCategoryRoomCounts({
    tenantId,
    propertyId: typeof branchFilter === 'string' || branchFilter instanceof mongoose.Types.ObjectId ? branchFilter : null,
    categories: rawCategories,
  });

  return {
    categories,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
}

export async function getRoomCategoryById({
  categoryId,
  tenantId,
  callerUser,
  callerRole,
  membership,
}) {
  if (!isValidObjectId(categoryId)) {
    throw new ApiError(400, 'Invalid room category ID format.');
  }

  const rawCategory = await RoomCategory.findOne({ _id: categoryId, tenantId }).lean();
  if (!rawCategory) {
    throw new ApiError(404, 'Room category not found.');
  }

  await assertPropertyAccess({
    propertyId: rawCategory.propertyId,
    tenantId,
    callerUser,
    callerRole,
    membership,
  });

  const [category] = await attachCategoryRoomCounts({
    tenantId,
    propertyId: rawCategory.propertyId,
    categories: [rawCategory],
  });

  return { category };
}

export async function updateRoomCategory({
  categoryId,
  tenantId,
  payload,
  callerUser,
  callerRole,
  membership,
}) {
  if (!isValidObjectId(categoryId)) {
    throw new ApiError(400, 'Invalid room category ID format.');
  }

  const category = await RoomCategory.findOne({ _id: categoryId, tenantId });
  if (!category) {
    throw new ApiError(404, 'Room category not found.');
  }

  await assertPropertyAccess({
    propertyId: category.propertyId,
    tenantId,
    callerUser,
    callerRole,
    membership,
  });

  const fields = [
    'name',
    'description',
    'basePrice',
    'breakfastPrice',
    'maxOccupancy',
    'bedConfiguration',
    'amenities',
    'images',
    'status',
  ];

  const updated = await withTransaction(async (session) => {
    const doc = await RoomCategory.findOne({ _id: categoryId, tenantId }).session(session);
    for (const field of fields) {
      if (payload[field] !== undefined) {
        if (field === 'status') {
          doc[field] = payload[field].toUpperCase();
        } else if (typeof payload[field] === 'string') {
          doc[field] = payload[field].trim();
        } else {
          doc[field] = payload[field];
        }
      }
    }
    await doc.save(sessionOpts(session));

    if (payload.totalRooms !== undefined) {
      await syncCategoryRoomCount({
        tenantId,
        propertyId: doc.propertyId,
        categoryId: doc._id,
        targetCount: payload.totalRooms,
        session,
      });
    }
    return doc;
  });

  const [enriched] = await attachCategoryRoomCounts({
    tenantId,
    propertyId: updated.propertyId,
    categories: [updated.toJSON()],
  });
  return { category: enriched };
}

export async function deleteRoomCategory({
  categoryId,
  tenantId,
  callerUser,
  callerRole,
  membership,
}) {
  if (!isValidObjectId(categoryId)) {
    throw new ApiError(400, 'Invalid room category ID format.');
  }

  const category = await RoomCategory.findOne({ _id: categoryId, tenantId });
  if (!category) {
    throw new ApiError(404, 'Room category not found.');
  }

  await assertPropertyAccess({
    propertyId: category.propertyId,
    tenantId,
    callerUser,
    callerRole,
    membership,
  });

  const activeRoomsCount = await Room.countDocuments({
    categoryId: category._id,
    isDeleted: false,
  });
  if (activeRoomsCount > 0) {
    throw new ApiError(409, 'Cannot delete room category while active rooms are assigned to it.');
  }

  const BookingRoomModel = mongoose.models.BookingRoom;
  const BookingModel = mongoose.models.Booking;
  if (BookingRoomModel && BookingModel) {
    const linkedBookingRooms = await BookingRoomModel.find({ categoryId: category._id })
      .select('bookingId')
      .lean();
    if (linkedBookingRooms.length > 0) {
      const bookingIds = linkedBookingRooms.map((br) => br.bookingId);
      const activeBookingsCount = await BookingModel.countDocuments({
        _id: { $in: bookingIds },
        bookingStatus: { $in: ACTIVE_BOOKING_INVENTORY_STATUSES },
      });
      if (activeBookingsCount > 0) {
        throw new ApiError(409, 'Cannot delete room category with active booking dependencies.');
      }
    }
  }

  await RoomCategory.deleteOne({ _id: category._id });
}
