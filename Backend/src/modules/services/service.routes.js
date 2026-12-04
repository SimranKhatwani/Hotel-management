import { Router } from 'express';
import { body } from 'express-validator';
import { authenticateUser } from '../../middleware/authenticate.js';
import { authorizePermission } from '../../middleware/authorize.js';
import { resolveBranch, validateBranchAccess } from '../../middleware/resolveBranch.js';
import { resolveTenant, validateTenantOwnership } from '../../middleware/resolveTenant.js';
import { validateRequest } from '../../middleware/validateRequest.js';
import { ENTITY_STATUS, FOLIO_CHARGE_TYPES } from '../../utils/constants.js';
import * as serviceController from './service.controller.js';

const router = Router();

const createServiceValidation = [
  body('name').trim().notEmpty().withMessage('Service name is required'),
  body('price').isFloat({ min: 0 }).withMessage('price must be >= 0'),
  body('chargeType').optional().isIn(Object.values(FOLIO_CHARGE_TYPES)),
];

const updateServiceValidation = [
  body('name').optional().trim().notEmpty(),
  body('price').optional().isFloat({ min: 0 }),
  body('chargeType').optional().isIn(Object.values(FOLIO_CHARGE_TYPES)),
  body('status').optional().isIn(Object.values(ENTITY_STATUS)),
];

router.use(authenticateUser, resolveTenant, validateTenantOwnership);

router.post(
  '/',
  resolveBranch,
  validateBranchAccess,
  authorizePermission('service.manage'),
  createServiceValidation,
  validateRequest,
  serviceController.createService
);
router.get('/', authorizePermission('service.view'), serviceController.getServices);
router.put(
  '/:id',
  authorizePermission('service.manage'),
  updateServiceValidation,
  validateRequest,
  serviceController.updateService
);
router.delete('/:id', authorizePermission('service.manage'), serviceController.deleteService);

export default router;
