import { env } from '../config/env.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import * as authService from '../services/auth.service.js';

const REFRESH_COOKIE_NAME = 'refreshToken';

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
  const { name, email, password, phone, accountType } = req.body;
  const result = await authService.registerCustomer({
    name,
    email,
    password,
    phone,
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

  res.cookie(
    REFRESH_COOKIE_NAME,
    result.refreshToken,
    getRefreshCookieOptions(result.refreshExpiresAt)
  );

  const isMobileClient =
    String(req.headers['x-client-platform'] || '').toLowerCase() === 'mobile';

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Login successful',
    data: {
      user: result.user,
      accessToken: result.accessToken,
      ...(isMobileClient ? { refreshToken: result.refreshToken } : {}),
      memberships: result.memberships,
    },
  });
});

export const refreshToken = asyncHandler(async (req, res) => {
  const rawRefreshToken = req.cookies?.[REFRESH_COOKIE_NAME] || req.body?.refreshToken;
  const result = await authService.rotateRefreshToken({
    rawRefreshToken,
    ip: req.ip,
    userAgent: req.get('user-agent'),
  });

  res.cookie(
    REFRESH_COOKIE_NAME,
    result.refreshToken,
    getRefreshCookieOptions(result.refreshExpiresAt)
  );

  const isMobileClient =
    String(req.headers['x-client-platform'] || '').toLowerCase() === 'mobile';

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Access token refreshed successfully',
    data: {
      accessToken: result.accessToken,
      ...(isMobileClient ? { refreshToken: result.refreshToken } : {}),
    },
  });
});

export const logout = asyncHandler(async (req, res) => {
  const rawRefreshToken = req.cookies?.[REFRESH_COOKIE_NAME] || req.body?.refreshToken;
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
