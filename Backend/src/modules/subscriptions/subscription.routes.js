import { Router } from 'express';
import { body } from 'express-validator';
import { authenticateUser } from '../../middleware/authenticate.js';
import { authorizePermission, authorizeRole } from '../../middleware/authorize.js';
import { resolveTenant } from '../../middleware/resolveTenant.js';
import { validateRequest } from '../../middleware/validateRequest.js';
import { BILLING_CYCLES, SUBSCRIPTION_STATUS } from '../../utils/constants.js';
import * as subscriptionController from './subscription.controller.js';

const router = Router();

const createSubValidation = [
  body('planId').notEmpty().withMessage('planId is required'),
  body('tenantId').optional().notEmpty(),
  body('billingCycle').optional().isIn(Object.values(BILLING_CYCLES)),
  body('status').optional().isIn(Object.values(SUBSCRIPTION_STATUS)),
];

const updateSubValidation = [
  body('planId').optional().notEmpty(),
  body('billingCycle').optional().isIn(Object.values(BILLING_CYCLES)),
  body('status').optional().isIn(Object.values(SUBSCRIPTION_STATUS)),
];

router.use(authenticateUser, resolveTenant);

router.get(
  '/',
  authorizeRole('SUPER_ADMIN', 'TENANT_OWNER'),
  subscriptionController.getSubscriptions
);

router.get(
  '/:id',
  authorizeRole('SUPER_ADMIN', 'TENANT_OWNER'),
  subscriptionController.getSubscription
);

router.post(
  '/',
  authorizeRole('SUPER_ADMIN', 'TENANT_OWNER'),
  createSubValidation,
  validateRequest,
  subscriptionController.createSubscription
);

router.put(
  '/:id',
  authorizeRole('SUPER_ADMIN', 'TENANT_OWNER'),
  updateSubValidation,
  validateRequest,
  subscriptionController.updateSubscription
);

// Super Admin dedicated subscription permission enforcement is also handled inside service for status/cross-tenant actions
export { authorizePermission };

export default router;
