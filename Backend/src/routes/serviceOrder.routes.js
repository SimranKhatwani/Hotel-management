import { Router } from 'express';
import { body } from 'express-validator';
import { authenticateUser } from '../middleware/authenticate.js';
import { authorizePermission } from '../middleware/authorize.js';
import { resolveTenant, validateTenantOwnership } from '../middleware/resolveTenant.js';
import { validateRequest } from '../middleware/validateRequest.js';
import { SERVICE_ORDER_STATUS } from '../utils/constants.js';
import { TABLE_RESERVATION_STATUS } from '../models/index.js';
import * as serviceController from '../controllers/service.controller.js';

const router = Router();

const createOrderValidation = [
  body('bookingId').notEmpty().withMessage('bookingId is required'),
  body('serviceId').notEmpty().withMessage('serviceId is required'),
  body('quantity').optional().isInt({ min: 1 }),
];

const updateStatusValidation = [
  body('status').isIn(Object.values(SERVICE_ORDER_STATUS)),
];

const updateTableStatusValidation = [
  body('status').isIn([TABLE_RESERVATION_STATUS.APPROVED, TABLE_RESERVATION_STATUS.CANCELLED]),
];

router.use(authenticateUser, resolveTenant, validateTenantOwnership);

router.get('/table-reservations', authorizePermission('service.view'), serviceController.getTableReservations);
router.patch(
  '/table-reservations/:id/status',
  authorizePermission('service.manage'),
  updateTableStatusValidation,
  validateRequest,
  serviceController.updateTableReservationStatus
);

router.post(
  '/',
  authorizePermission('service.manage'),
  createOrderValidation,
  validateRequest,
  serviceController.createServiceOrder
);
router.get('/', authorizePermission('service.view'), serviceController.getServiceOrders);
router.patch(
  '/:id/status',
  authorizePermission('service.manage'),
  updateStatusValidation,
  validateRequest,
  serviceController.updateServiceOrderStatus
);

export default router;
