import { Router } from 'express';
import { body } from 'express-validator';
import { authenticateUser } from '../../middleware/authenticate.js';
import { authorizePermission } from '../../middleware/authorize.js';
import { resolveBranch, validateBranchAccess } from '../../middleware/resolveBranch.js';
import { resolveTenant, validateTenantOwnership } from '../../middleware/resolveTenant.js';
import { validateRequest } from '../../middleware/validateRequest.js';
import { ENTITY_STATUS, RATE_TYPES } from '../../utils/constants.js';
import * as rateController from './rate.controller.js';

const router = Router();

const createRateValidation = [
  body('categoryId').notEmpty().withMessage('categoryId is required'),
  body('startDate').isISO8601().withMessage('startDate must be a valid ISO date'),
  body('endDate').isISO8601().withMessage('endDate must be a valid ISO date'),
  body('price').isFloat().withMessage('price must be a number'),
  body('rateType').isIn(Object.values(RATE_TYPES)).withMessage('rateType must be FIXED or PERCENTAGE'),
  body('daysOfWeek').optional().isArray(),
  body('priority').optional().isInt(),
];

const updateRateValidation = [
  body('startDate').optional().isISO8601(),
  body('endDate').optional().isISO8601(),
  body('price').optional().isFloat(),
  body('rateType').optional().isIn(Object.values(RATE_TYPES)),
  body('daysOfWeek').optional().isArray(),
  body('priority').optional().isInt(),
  body('status').optional().isIn(Object.values(ENTITY_STATUS)),
];

router.use(authenticateUser, resolveTenant, validateTenantOwnership);

router.post(
  '/',
  resolveBranch,
  validateBranchAccess,
  authorizePermission('rate.manage'),
  createRateValidation,
  validateRequest,
  rateController.createRate
);

router.get('/', authorizePermission('rate.view'), rateController.getRates);
router.get('/:id', authorizePermission('rate.view'), rateController.getRate);
router.put(
  '/:id',
  authorizePermission('rate.manage'),
  updateRateValidation,
  validateRequest,
  rateController.updateRate
);
router.delete('/:id', authorizePermission('rate.manage'), rateController.deleteRate);

export default router;
