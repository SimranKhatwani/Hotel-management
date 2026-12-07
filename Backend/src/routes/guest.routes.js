import { Router } from 'express';
import { body } from 'express-validator';
import { authenticateUser } from '../middleware/authenticate.js';
import { authorizePermission } from '../middleware/authorize.js';
import { resolveTenant, validateTenantOwnership } from '../middleware/resolveTenant.js';
import { validateRequest } from '../middleware/validateRequest.js';
import { ENTITY_STATUS, GUEST_ID_TYPES } from '../utils/constants.js';
import * as guestController from '../controllers/guest.controller.js';

const router = Router();

const createGuestValidation = [
  body('name').trim().notEmpty().withMessage('Guest name is required').isLength({ min: 2, max: 120 }),
  body('phone').trim().notEmpty().withMessage('Guest phone is required').matches(/^\d{10}$/).withMessage('Guest phone must contain exactly 10 digits'),
  body('email').optional({ nullable: true, checkFalsy: true }).isEmail().normalizeEmail(),
  body('idType').optional().isIn(Object.values(GUEST_ID_TYPES)),
  body('isVIP').optional().isBoolean(),
];

const updateGuestValidation = [
  body('name').optional().trim().isLength({ min: 2, max: 120 }),
  body('phone').optional({ nullable: true, checkFalsy: true }).trim().matches(/^\d{10}$/).withMessage('Guest phone must contain exactly 10 digits'),
  body('email').optional({ nullable: true, checkFalsy: true }).isEmail().normalizeEmail(),
  body('idType').optional().isIn(Object.values(GUEST_ID_TYPES)),
  body('isVIP').optional().isBoolean(),
];

const statusValidation = [
  body('status').notEmpty().isIn(Object.values(ENTITY_STATUS)),
];

router.use(authenticateUser, resolveTenant, validateTenantOwnership);

router.post('/', authorizePermission('guest.manage'), createGuestValidation, validateRequest, guestController.createGuest);
router.get('/', authorizePermission('guest.view'), guestController.getGuests);
router.get('/:id', authorizePermission('guest.view'), guestController.getGuest);
router.put('/:id', authorizePermission('guest.manage'), updateGuestValidation, validateRequest, guestController.updateGuest);
router.patch('/:id/status', authorizePermission('guest.manage'), statusValidation, validateRequest, guestController.updateGuestStatus);
router.get('/:id/bookings', authorizePermission('guest.view'), guestController.getGuestBookings);

export default router;
