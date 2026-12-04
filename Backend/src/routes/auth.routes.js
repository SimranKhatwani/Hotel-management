import { Router } from 'express';
import { authenticateUser } from '../middleware/authenticate.js';
import { authLimiter, strictAuthLimiter } from '../middleware/rateLimiter.js';
import { validateRequest } from '../middleware/validateRequest.js';
import * as authController from '../controllers/auth.controller.js';
import {
  forgotPasswordValidation,
  loginValidation,
  registerValidation,
  resendVerificationValidation,
  resetPasswordValidation,
  verifyEmailValidation,
} from '../validations/auth.validation.js';

const router = Router();

router.post('/register', authLimiter, registerValidation, validateRequest, authController.register);
router.post('/login', authLimiter, loginValidation, validateRequest, authController.login);
router.post('/logout', authController.logout);
router.post('/refresh-token', authLimiter, authController.refreshToken);
router.post(
  '/verify-email',
  strictAuthLimiter,
  verifyEmailValidation,
  validateRequest,
  authController.verifyEmail
);
router.post(
  '/resend-verification',
  strictAuthLimiter,
  resendVerificationValidation,
  validateRequest,
  authController.resendVerification
);
router.post(
  '/forgot-password',
  strictAuthLimiter,
  forgotPasswordValidation,
  validateRequest,
  authController.forgotPassword
);
router.post(
  '/reset-password',
  strictAuthLimiter,
  resetPasswordValidation,
  validateRequest,
  authController.resetPassword
);
router.get('/me', authenticateUser, authController.getMe);

export default router;
