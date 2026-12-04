import { Router } from 'express';
import { body } from 'express-validator';
import { authenticateUser } from '../middleware/authenticate.js';
import { authorizePermission } from '../middleware/authorize.js';
import { resolveTenant, validateTenantOwnership } from '../middleware/resolveTenant.js';
import { validateRequest } from '../middleware/validateRequest.js';
import * as frontdeskController from '../controllers/frontdesk.controller.js';

const router = Router();

const checkInValidation = [
  body('roomIds').optional().isArray({ min: 1 }).withMessage('roomIds must be a non-empty array'),
  body('reallocateRooms')
    .optional()
    .isArray({ min: 1 })
    .withMessage('reallocateRooms must be a non-empty array'),
];

router.use(authenticateUser, resolveTenant, validateTenantOwnership);

router.get('/arrivals', authorizePermission('booking.view'), frontdeskController.getArrivals);
router.get('/departures', authorizePermission('booking.view'), frontdeskController.getDepartures);
router.post(
  '/:bookingId/check-in',
  authorizePermission('frontdesk.checkin'),
  checkInValidation,
  validateRequest,
  frontdeskController.checkIn
);
router.post('/:bookingId/check-out', authorizePermission('frontdesk.checkout'), frontdeskController.checkOut);

export default router;
