import { sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import * as userService from '../services/user.service.js';

export const getUsers = asyncHandler(async (req, res) => {
  const result = await userService.listUsers(req.query);
  return sendSuccess(res, { statusCode: 200, message: 'Users fetched successfully', data: result });
});

export const getProfile = asyncHandler(async (req, res) => {
  return sendSuccess(res, {
    statusCode: 200,
    message: 'User profile fetched successfully',
    data: { user: req.user.toJSON() },
  });
});

export const updateProfile = asyncHandler(async (req, res) => {
  const updated = await userService.updateOwnProfile(req.user, {
    name: req.body.name,
    phone: req.body.phone,
  });
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Profile updated successfully',
    data: { user: updated },
  });
});

export const updateUserStatus = asyncHandler(async (req, res) => {
  const updated = await userService.updateUserStatus(req.params.id, req.body.status, req.user);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'User status updated successfully',
    data: { user: updated },
  });
});
