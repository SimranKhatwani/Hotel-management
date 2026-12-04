import mongoose from 'mongoose';
import { Room, RoomCategory } from '../../models/index.js';
import { ApiError } from '../../utils/apiError.js';
import { ACTIVE_BOOKING_INVENTORY_STATUSES, ENTITY_STATUS } from '../../utils/constants.js';
import {
  assertPropertyAccess,
  getAccessibleBranchFilter,
  isValidObjectId,
  parsePagination,
} from '../../utils/rbacHelpers.js';

export async function createRoomCategory({ tenantId, propertyId, payload }) {
  const existing = await RoomCategory.findOne({
    propertyId,
    name: payload.name.trim(),
  });
  if (existing) {
    throw new ApiError(409, `Room category '${payload.name.trim()}' already exists for this branch.`);
  }

  const category = await RoomCategory.create({
    tenantId,
    propertyId,
    name: payload.name.trim(),
    description: payload.description?.trim() || '',
    basePrice: payload.basePrice,
    maxOccupancy: payload.maxOccupancy,
    bedConfiguration: payload.bedConfiguration?.trim() || '1 Queen Bed',
    amenities: payload.amenities || [],
    images: payload.images || [],
    status: payload.status ? payload.status.toUpperCase() : ENTITY_STATUS.ACTIVE,
  });

  return { category: category.toJSON() };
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

  const [categories, total] = await Promise.all([
    RoomCategory.find(filter).sort({ basePrice: 1, name: 1 }).skip(skip).limit(limit).lean(),
    RoomCategory.countDocuments(filter),
  ]);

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

  const category = await RoomCategory.findOne({ _id: categoryId, tenantId }).lean();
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
    'maxOccupancy',
    'bedConfiguration',
    'amenities',
    'images',
    'status',
  ];
  for (const field of fields) {
    if (payload[field] !== undefined) {
      if (field === 'status') {
        category[field] = payload[field].toUpperCase();
      } else if (typeof payload[field] === 'string') {
        category[field] = payload[field].trim();
      } else {
        category[field] = payload[field];
      }
    }
  }

  await category.save();
  return { category: category.toJSON() };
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
