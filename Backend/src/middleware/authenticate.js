import { User } from '../models/index.js';
import { ApiError } from '../utils/apiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { USER_STATUS } from '../utils/constants.js';
import { verifyAccessToken } from '../utils/generateTokens.js';

/**
 * Authenticates incoming requests via Bearer JWT and verifies active user status in MongoDB.
 */
export const authenticateUser = asyncHandler(async (req, _res, next) => {
  const authHeader = req.headers.authorization;
  let token = null;

  if (authHeader && authHeader.startsWith('Bearer ')) {
    token = authHeader.slice(7).trim();
  }

  if (!token) {
    throw new ApiError(401, 'Authentication required. Please provide a valid Bearer token.');
  }

  let decoded;
  try {
    decoded = verifyAccessToken(token);
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      throw new ApiError(401, 'Access token has expired.');
    }
    throw new ApiError(401, 'Invalid access token.');
  }

  if (!decoded?.sub) {
    throw new ApiError(401, 'Invalid token payload.');
  }

  const user = await User.findById(decoded.sub);
  if (!user) {
    throw new ApiError(401, 'Authenticated user account no longer exists.');
  }

  if (user.status !== USER_STATUS.ACTIVE) {
    throw new ApiError(403, `Access denied. Account status is ${user.status}.`);
  }

  req.user = user;
  next();
});
