import { Router } from 'express';
import { body } from 'express-validator';
import { authenticateUser } from '../middleware/authenticate.js';
import { authorizePermission, authorizeRole } from '../middleware/authorize.js';
import { validateRequest } from '../middleware/validateRequest.js';
import { BILLING_CYCLES, ENTITY_STATUS } from '../utils/constants.js';
import * as planController from '../controllers/plan.controller.js';

const router = Router();

const createPlanValidation = [
  body('planName').trim().notEmpty().withMessage('planName is required').isLength({ min: 2, max: 100 }),
  body('description').optional().isString(),
  body('price').isFloat({ min: 0 }).withMessage('price must be a non-negative number'),
  body('billingCycle')
    .notEmpty()
    .isIn(Object.values(BILLING_CYCLES))
    .withMessage(`billingCycle must be one of: ${Object.values(BILLING_CYCLES).join(', ')}`),
  body('branchLimit').isInt({ min: 1 }).withMessage('branchLimit must be at least 1'),
  body('roomLimit').isInt({ min: 1 }).withMessage('roomLimit must be at least 1'),
  body('staffLimit').isInt({ min: 1 }).withMessage('staffLimit must be at least 1'),
  body('features').optional().isObject(),
];

const updatePlanValidation = [
  body('planName').optional().trim().isLength({ min: 2, max: 100 }),
  body('description').optional().isString(),
  body('price').optional().isFloat({ min: 0 }),
  body('billingCycle').optional().isIn(Object.values(BILLING_CYCLES)),
  body('branchLimit').optional().isInt({ min: 1 }),
  body('roomLimit').optional().isInt({ min: 1 }),
  body('staffLimit').optional().isInt({ min: 1 }),
  body('features').optional().isObject(),
  body('status').optional().isIn(Object.values(ENTITY_STATUS)),
];

router.use(authenticateUser);

router.get('/', planController.getPlans);
router.get('/:id', planController.getPlan);

router.post(
  '/',
  authorizeRole('SUPER_ADMIN'),
  authorizePermission('superadmin.plan.manage'),
  createPlanValidation,
  validateRequest,
  planController.createPlan
);

router.put(
  '/:id',
  authorizeRole('SUPER_ADMIN'),
  authorizePermission('superadmin.plan.manage'),
  updatePlanValidation,
  validateRequest,
  planController.updatePlan
);

router.delete(
  '/:id',
  authorizeRole('SUPER_ADMIN'),
  authorizePermission('superadmin.plan.manage'),
  planController.deletePlan
);

export default router;
