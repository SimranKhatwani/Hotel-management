import { Router } from 'express';
import { body } from 'express-validator';
import { authenticateUser } from '../../middleware/authenticate.js';
import { authorizePermission } from '../../middleware/authorize.js';
import { resolveTenant, validateTenantOwnership } from '../../middleware/resolveTenant.js';
import { validateRequest } from '../../middleware/validateRequest.js';
import { FOLIO_CHARGE_TYPES } from '../../utils/constants.js';
import * as folioController from './folio.controller.js';

const router = Router();

const addChargeValidation = [
  body('chargeType').isIn(Object.values(FOLIO_CHARGE_TYPES)),
  body('amount').isFloat({ gt: 0 }).withMessage('amount must be greater than 0'),
  body('description').trim().notEmpty().withMessage('description is required'),
  body('taxRate').optional().isFloat({ min: 0, max: 1 }).withMessage('taxRate must be between 0 and 1'),
  body('taxAmount').optional().isFloat({ min: 0 }).withMessage('taxAmount must be >= 0'),
];

router.use(authenticateUser, resolveTenant, validateTenantOwnership);

router.get('/', authorizePermission('folio.view'), folioController.getFolios);
router.get('/:id', authorizePermission('folio.view'), folioController.getFolio);
router.post(
  '/:id/charges',
  authorizePermission('folio.manage'),
  addChargeValidation,
  validateRequest,
  folioController.addCharge
);

export default router;
