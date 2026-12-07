import { Router } from 'express';
import { body } from 'express-validator';
import { authenticateUser } from '../middleware/authenticate.js';
import { authorizePermission, authorizeRole } from '../middleware/authorize.js';
import { validateRequest } from '../middleware/validateRequest.js';
import { USER_STATUS } from '../utils/constants.js';
import * as userController from '../controllers/user.controller.js';

const router = Router();

const updateProfileValidation = [
  body('name').optional().trim().isLength({ min: 2, max: 100 }),
  body('phone').optional({ nullable: true, checkFalsy: true }).trim().matches(/^\d{10}$/).withMessage('Phone number must contain exactly 10 digits'),
];

const updateStatusValidation = [
  body('status').notEmpty().isIn(Object.values(USER_STATUS)),
];

router.use(authenticateUser);

router.get('/profile', userController.getProfile);
router.put('/profile', updateProfileValidation, validateRequest, userController.updateProfile);

router.get(
  '/',
  authorizeRole('SUPER_ADMIN'),
  authorizePermission('superadmin.tenant.manage'),
  userController.getUsers
);

router.patch(
  '/:id/status',
  authorizeRole('SUPER_ADMIN'),
  authorizePermission('superadmin.tenant.manage'),
  updateStatusValidation,
  validateRequest,
  userController.updateUserStatus
);

export default router;
