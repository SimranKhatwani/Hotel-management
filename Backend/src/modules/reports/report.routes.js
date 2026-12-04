import { Router } from 'express';
import { authenticateUser } from '../../middleware/authenticate.js';
import { authorizePermission } from '../../middleware/authorize.js';
import { requireFeature } from '../../middleware/requireFeature.js';
import { resolveTenant, validateTenantOwnership } from '../../middleware/resolveTenant.js';
import * as reportController from './report.controller.js';

const router = Router();

router.use(authenticateUser, resolveTenant, validateTenantOwnership, authorizePermission('reports.view'));

router.get('/dashboard', reportController.getDashboard);
router.get('/bookings', reportController.getBookings);
router.get('/payments', reportController.getPayments);

// Subscription-gated advanced reports
router.get('/revenue', requireFeature('advancedReports'), reportController.getRevenue);
router.get('/occupancy', requireFeature('advancedReports'), reportController.getOccupancy);
router.get('/gst', requireFeature('advancedReports'), reportController.getGst);

export default router;
