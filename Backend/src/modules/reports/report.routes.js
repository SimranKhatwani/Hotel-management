import { Router } from 'express';
import { query } from 'express-validator';
import { authenticateUser } from '../../middleware/authenticate.js';
import { authorizePermission } from '../../middleware/authorize.js';
import { requireFeature } from '../../middleware/requireFeature.js';
import { resolveTenant, validateTenantOwnership } from '../../middleware/resolveTenant.js';
import { validateRequest } from '../../middleware/validateRequest.js';
import * as reportController from './report.controller.js';

const router = Router();

const exportValidation = [
  query('type')
    .notEmpty()
    .isIn(['revenue', 'payments', 'bookings', 'guests', 'occupancy'])
    .withMessage('type must be one of: revenue, payments, bookings, guests, occupancy'),
  query('format').optional().isIn(['csv']).withMessage("format must be 'csv'"),
  query('propertyId').optional().isMongoId().withMessage('propertyId must be a valid MongoDB ID'),
  query('fromDate').optional().isISO8601().withMessage('fromDate must be a valid ISO date'),
  query('toDate').optional().isISO8601().withMessage('toDate must be a valid ISO date'),
];

router.use(authenticateUser, resolveTenant, validateTenantOwnership, authorizePermission('reports.view'));

router.get(
  '/export',
  authorizePermission('reports.export'),
  exportValidation,
  validateRequest,
  reportController.exportReport
);
router.get('/dashboard', reportController.getDashboard);
router.get('/bookings', reportController.getBookings);
router.get('/payments', reportController.getPayments);

// Subscription-gated advanced reports
router.get('/revenue', requireFeature('advancedReports'), reportController.getRevenue);
router.get('/occupancy', requireFeature('advancedReports'), reportController.getOccupancy);
router.get('/gst', requireFeature('advancedReports'), reportController.getGst);

export default router;
