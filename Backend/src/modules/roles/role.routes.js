import { Router } from 'express';
import { body } from 'express-validator';
import { authenticateUser } from '../../middleware/authenticate.js';
import { authorizePermission } from '../../middleware/authorize.js';
import { resolveTenant } from '../../middleware/resolveTenant.js';
import { validateRequest } from '../../middleware/validateRequest.js';
import { ENTITY_STATUS, ROLE_SCOPES } from '../../utils/constants.js';
import * as roleController from './role.controller.js';

const router = Router();

const createRoleValidation = [
  body('name').trim().notEmpty().withMessage('Role name is required').isLength({ min: 2, max: 80 }),
  body('code')
    .trim()
    .notEmpty()
    .withMessage('Role code is required')
    .matches(/^[A-Za-z0-9_]+$/)
    .withMessage('Role code may contain only letters, numbers, and underscores'),
  body('scope')
    .notEmpty()
    .withMessage('Role scope is required')
    .isIn(Object.values(ROLE_SCOPES))
    .withMessage(`Scope must be one of: ${Object.values(ROLE_SCOPES).join(', ')}`),
  body('description').optional().isString(),
  body('permissionIds').optional().isArray().withMessage('permissionIds must be an array'),
];

const updateRoleValidation = [
  body('name').optional().trim().isLength({ min: 2, max: 80 }),
  body('code')
    .optional()
    .trim()
    .matches(/^[A-Za-z0-9_]+$/),
  body('scope').optional().isIn(Object.values(ROLE_SCOPES)),
  body('status').optional().isIn(Object.values(ENTITY_STATUS)),
  body('description').optional().isString(),
];

const updatePermissionsValidation = [
  body('permissionIds').isArray().withMessage('permissionIds must be an array of permission IDs'),
];

router.use(authenticateUser, resolveTenant);

router.get('/', authorizePermission('role.view'), roleController.getRoles);
router.get('/:id', authorizePermission('role.view'), roleController.getRole);
router.post('/', authorizePermission('role.create'), createRoleValidation, validateRequest, roleController.createRole);
router.put('/:id', authorizePermission('role.update'), updateRoleValidation, validateRequest, roleController.updateRole);
router.delete('/:id', authorizePermission('role.delete'), roleController.deleteRole);

router.get('/:id/permissions', authorizePermission('role.view'), roleController.getRolePermissions);
router.put(
  '/:id/permissions',
  authorizePermission('role.update'),
  updatePermissionsValidation,
  validateRequest,
  roleController.updateRolePermissions
);

export default router;
