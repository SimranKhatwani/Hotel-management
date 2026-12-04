import { Router } from 'express';
import { body } from 'express-validator';
import { authenticateUser } from '../../middleware/authenticate.js';
import { authorizePermission } from '../../middleware/authorize.js';
import { resolveTenant, validateTenantOwnership } from '../../middleware/resolveTenant.js';
import { validateRequest } from '../../middleware/validateRequest.js';
import { SERVICE_ORDER_STATUS } from '../../utils/constants.js';
import * as serviceController from './service.controller.js';

const router = Router();

const createOrderValidation = [
  body('bookingId').notEmpty().withMessage('bookingId is required'),
  body('serviceId').notEmpty().withMessage('serviceId is required'),
  body('quantity').optional().isInt({ min: 1 }),
];

const updateStatusValidation = [
  body('status').isIn(Object.values(SERVICE_ORDER_STATUS)),
];

router.use(authenticateUser, resolveTenant, validateTenantOwnership);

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
