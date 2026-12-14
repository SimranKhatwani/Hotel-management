import { Router } from 'express';
import { body } from 'express-validator';
import { authenticateUser } from '../middleware/authenticate.js';
import { authorizePermission } from '../middleware/authorize.js';
import { resolveBranch, validateBranchAccess } from '../middleware/resolveBranch.js';
import { resolveTenant, validateTenantOwnership } from '../middleware/resolveTenant.js';
import { validateRequest } from '../middleware/validateRequest.js';
import * as hotelProfileController from '../controllers/hotelProfile.controller.js';

const router = Router();

const profileValidation = [
  body('hotelName').optional().trim().isLength({ min: 2, max: 150 }),
  body('slug').optional().trim().matches(/^[a-z0-9-]+$/).withMessage('slug must contain lowercase letters, numbers, and hyphens only'),
  body('email').optional({ nullable: true, checkFalsy: true }).isEmail().normalizeEmail(),
  body('phone').optional({ nullable: true, checkFalsy: true }).trim().matches(/^\d{10}$/).withMessage('Phone number must contain exactly 10 digits'),
  body('GSTIN').optional({ nullable: true, checkFalsy: true }).trim().isLength({ min: 15, max: 15 }),
  body('gstRate').optional().isFloat({ min: 0, max: 28 }).withMessage('gstRate must be between 0 and 28'),
  body('roomServiceSettings').optional().isObject(),
  body('roomServiceSettings.enabled').optional().isBoolean(),
  body('roomServiceSettings.startTime').optional().isString().trim().isLength({ max: 10 }),
  body('roomServiceSettings.endTime').optional().isString().trim().isLength({ max: 10 }),
  body('roomServiceSettings.minOrderAmount').optional().isFloat({ min: 0 }),
  body('roomServiceSettings.serviceChargeRate').optional().isFloat({ min: 0, max: 30 }),
  body('amenities').optional().isArray(),
  body('policies').optional().isArray(),
  body('images').optional().isArray(),
  body('isPublished').optional().isBoolean(),
];

router.use(authenticateUser, resolveTenant, validateTenantOwnership);

router.get('/', authorizePermission('hotel.view'), hotelProfileController.getHotelProfiles);
router.get(
  '/:propertyId',
  resolveBranch,
  validateBranchAccess,
  authorizePermission('hotel.view'),
  hotelProfileController.getHotelProfileByProperty
);
router.post(
  '/',
  resolveBranch,
  validateBranchAccess,
  authorizePermission('hotel.manage'),
  profileValidation,
  validateRequest,
  hotelProfileController.saveHotelProfile
);
router.put(
  '/',
  resolveBranch,
  validateBranchAccess,
  authorizePermission('hotel.manage'),
  profileValidation,
  validateRequest,
  hotelProfileController.saveHotelProfile
);

export default router;
