import { env } from '../config/env.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import * as authService from '../services/auth.service.js';

const REFRESH_COOKIE_NAME = 'refreshToken';

function isMobileClient(req) {
  return req.get('x-client-platform')?.trim().toLowerCase() === 'mobile';
}

function getRefreshCookieOptions(expiresAt) {
  return {
    httpOnly: true,
    secure: env.IS_PRODUCTION,
    sameSite: env.IS_PRODUCTION ? 'strict' : 'lax',
    path: '/api/auth',
    expires: expiresAt,
  };
}

export const register = asyncHandler(async (req, res) => {
  const { name, email, password, phone, propertyId, accountType } = req.body;
  const result = await authService.registerCustomer({
    name,
    email,
    password,
    phone,
    propertyId,
    requestedAccountType: accountType,
  });

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Customer registered successfully',
    data: result,
  });
});

export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const result = await authService.loginUser({
    email,
    password,
    ip: req.ip,
    userAgent: req.get('user-agent'),
  });

  const mobile = isMobileClient(req);
  if (!mobile) {
    res.cookie(
      REFRESH_COOKIE_NAME,
      result.refreshToken,
      getRefreshCookieOptions(result.refreshExpiresAt)
    );
  }

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Login successful',
    data: {
      user: result.user,
      accessToken: result.accessToken,
      ...(mobile ? { refreshToken: result.refreshToken } : {}),
      memberships: result.memberships,
    },
  });
});

export const refreshToken = asyncHandler(async (req, res) => {
  const mobile = isMobileClient(req);
  const rawRefreshToken = mobile
    ? req.body?.refreshToken || req.cookies?.[REFRESH_COOKIE_NAME]
    : req.cookies?.[REFRESH_COOKIE_NAME];
  const result = await authService.rotateRefreshToken({
    rawRefreshToken,
    ip: req.ip,
    userAgent: req.get('user-agent'),
  });

  if (!mobile) {
    res.cookie(
      REFRESH_COOKIE_NAME,
      result.refreshToken,
      getRefreshCookieOptions(result.refreshExpiresAt)
    );
  }

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Access token refreshed successfully',
    data: {
      accessToken: result.accessToken,
      ...(mobile ? { refreshToken: result.refreshToken } : {}),
    },
  });
});

export const logout = asyncHandler(async (req, res) => {
  const mobile = isMobileClient(req);
  const rawRefreshToken = mobile
    ? req.body?.refreshToken || req.cookies?.[REFRESH_COOKIE_NAME]
    : req.cookies?.[REFRESH_COOKIE_NAME];
  await authService.logoutUser({ rawRefreshToken });

  res.clearCookie(REFRESH_COOKIE_NAME, {
    httpOnly: true,
    secure: env.IS_PRODUCTION,
    sameSite: env.IS_PRODUCTION ? 'strict' : 'lax',
    path: '/api/auth',
  });

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Logged out successfully',
    data: {},
  });
});

export const forgotPassword = asyncHandler(async (req, res) => {
  await authService.initiateForgotPassword({ email: req.body.email });

  return sendSuccess(res, {
    statusCode: 200,
    message: 'If an active account exists for that email, password reset instructions have been processed.',
    data: {},
  });
});

export const resetPassword = asyncHandler(async (req, res) => {
  const { token, password } = req.body;
  await authService.resetUserPassword({ token, newPassword: password });

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Password has been reset successfully. Please log in with your new password.',
    data: {},
  });
});

export const verifyEmail = asyncHandler(async (req, res) => {
  const result = await authService.verifyUserEmail({ token: req.body.token });

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Email address verified successfully.',
    data: result,
  });
});

export const resendVerification = asyncHandler(async (req, res) => {
  await authService.resendVerificationEmail({ email: req.body.email });

  return sendSuccess(res, {
    statusCode: 200,
    message: 'If an unverified active account exists for that email, a verification message has been sent.',
    data: {},
  });
});

export const getMe = asyncHandler(async (req, res) => {
  const profile = await authService.getCurrentUserProfile(req.user);

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Current user fetched successfully',
    data: profile,
  });
});
