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
  body('tenantId').notEmpty().withMessage('tenantId is required'),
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

// Direct subscription creation and plan switching are restricted to Super Admin.
// Future Phase Hook: Add a payment-verified tenant self-service upgrade endpoint (e.g., POST /api/subscriptions/upgrade)
// that verifies a completed gateway payment before invoking createOrSwitchSubscription.
router.post(
  '/',
  authorizeRole('SUPER_ADMIN'),
  authorizePermission('superadmin.subscription.manage'),
  createSubValidation,
  validateRequest,
  subscriptionController.createSubscription
);

router.put(
  '/:id',
  authorizeRole('SUPER_ADMIN'),
  authorizePermission('superadmin.subscription.manage'),
  updateSubValidation,
  validateRequest,
  subscriptionController.updateSubscription
);

export default router;
