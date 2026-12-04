import { Router } from 'express';
import { authenticateUser } from '../../middleware/authenticate.js';
import { authorizePermission } from '../../middleware/authorize.js';
import { resolveTenant, validateTenantOwnership } from '../../middleware/resolveTenant.js';
import * as frontdeskController from './frontdesk.controller.js';

const router = Router();

router.use(authenticateUser, resolveTenant, validateTenantOwnership);

router.get('/arrivals', authorizePermission('booking.view'), frontdeskController.getArrivals);
router.get('/departures', authorizePermission('booking.view'), frontdeskController.getDepartures);
router.post('/:bookingId/check-in', authorizePermission('frontdesk.checkin'), frontdeskController.checkIn);
router.post('/:bookingId/check-out', authorizePermission('frontdesk.checkout'), frontdeskController.checkOut);

export default router;
