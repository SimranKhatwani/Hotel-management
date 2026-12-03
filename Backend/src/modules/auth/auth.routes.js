import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { authenticateUser } from '../../middleware/authenticate.js';
import { validateRequest } from '../../middleware/validateRequest.js';
import * as authController from './auth.controller.js';
import {
  forgotPasswordValidation,
  loginValidation,
  registerValidation,
  resetPasswordValidation,
} from './auth.validation.js';

const router = Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many authentication attempts. Please try again later.',
  },
});

router.post('/register', authLimiter, registerValidation, validateRequest, authController.register);
router.post('/login', authLimiter, loginValidation, validateRequest, authController.login);
router.post('/logout', authController.logout);
router.post('/refresh-token', authLimiter, authController.refreshToken);
router.post('/forgot-password', authLimiter, forgotPasswordValidation, validateRequest, authController.forgotPassword);
router.post('/reset-password', authLimiter, resetPasswordValidation, validateRequest, authController.resetPassword);
router.get('/me', authenticateUser, authController.getMe);

export default router;
