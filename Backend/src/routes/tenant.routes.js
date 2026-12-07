import { Router } from 'express';
import { body } from 'express-validator';
import { authenticateUser } from '../middleware/authenticate.js';
import { authorizePermission, authorizeRole } from '../middleware/authorize.js';
import { resolveTenant, validateTenantOwnership } from '../middleware/resolveTenant.js';
import { validateRequest } from '../middleware/validateRequest.js';
import { ENTITY_STATUS } from '../utils/constants.js';
import * as tenantController from '../controllers/tenant.controller.js';

const router = Router();

const onboardValidation = [
  body('name').trim().notEmpty().withMessage('Tenant name is required'),
  body('code')
    .trim()
    .notEmpty()
    .withMessage('Tenant code is required')
    .matches(/^[A-Za-z0-9_-]+$/),
  body('owner.name').trim().notEmpty().withMessage('Owner name is required'),
  body('owner.email').trim().isEmail().withMessage('Valid owner email is required').normalizeEmail(),
  body('owner.password').isLength({ min: 8 }).withMessage('Owner password must be at least 8 characters'),
  body('owner.phone').optional({ nullable: true, checkFalsy: true }).trim().matches(/^\d{10}$/).withMessage('Owner phone must contain exactly 10 digits'),
  body('planId').optional({ nullable: true, checkFalsy: true }).isMongoId().withMessage('planId must be a valid ID'),
];

const updateTenantValidation = [
  body('name').optional().trim().isLength({ min: 2, max: 150 }),
  body('status').optional().isIn(Object.values(ENTITY_STATUS)),
];

router.use(authenticateUser);

router.post(
  '/onboard',
  authorizeRole('SUPER_ADMIN'),
  authorizePermission('superadmin.tenant.manage'),
  onboardValidation,
  validateRequest,
  tenantController.onboardTenant
);

router.get('/', resolveTenant, authorizePermission('tenant.view'), tenantController.getTenants);
router.get(
  '/:tenantId',
  resolveTenant,
  validateTenantOwnership,
  authorizePermission('tenant.view'),
  tenantController.getTenant
);
router.put(
  '/:tenantId',
  resolveTenant,
  validateTenantOwnership,
  authorizePermission('tenant.update'),
  updateTenantValidation,
  validateRequest,
  tenantController.updateTenant
);

export default router;
