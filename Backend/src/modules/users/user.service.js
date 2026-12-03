import { User } from '../../models/index.js';
import { ApiError } from '../../utils/apiError.js';
import { USER_STATUS } from '../../utils/constants.js';
import { isValidObjectId, parsePagination } from '../../utils/rbacHelpers.js';

export async function listUsers(query) {
  const { page, limit, skip } = parsePagination(query);
  const filter = {};

  if (query.accountType) {
    filter.accountType = query.accountType.toUpperCase();
  }
  if (query.status) {
    filter.status = query.status.toUpperCase();
  }

  const [users, total] = await Promise.all([
    User.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    User.countDocuments(filter),
  ]);

  return {
    users: users.map((u) => u.toJSON()),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
}

export async function updateOwnProfile(user, { name, phone }) {
  if (name !== undefined) user.name = name.trim();
  if (phone !== undefined) user.phone = phone;
  await user.save();
  return user.toJSON();
}

export async function updateUserStatus(userId, status, callerUser) {
  if (!isValidObjectId(userId)) {
    throw new ApiError(400, 'Invalid user ID format.');
  }

  if (userId.toString() === callerUser._id.toString()) {
    throw new ApiError(400, 'You cannot change your own account status.');
  }

  const normalizedStatus = status.toUpperCase();
  if (!Object.values(USER_STATUS).includes(normalizedStatus)) {
    throw new ApiError(400, `Status must be one of: ${Object.values(USER_STATUS).join(', ')}`);
  }

  const user = await User.findById(userId);
  if (!user) {
    throw new ApiError(404, 'User not found.');
  }

  user.status = normalizedStatus;
  await user.save();
  return user.toJSON();
}
