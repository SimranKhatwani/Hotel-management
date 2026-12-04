import { Router } from 'express';
import { body } from 'express-validator';
import { authenticateUser } from '../../middleware/authenticate.js';
import { authorizePermission } from '../../middleware/authorize.js';
import { resolveBranch, resolveBranchWithOptions, validateBranchAccess } from '../../middleware/resolveBranch.js';
import { resolveTenant, validateTenantOwnership } from '../../middleware/resolveTenant.js';
import { validateRequest } from '../../middleware/validateRequest.js';
import { ENTITY_STATUS } from '../../utils/constants.js';
import * as branchController from './branch.controller.js';

const router = Router();

const createBranchValidation = [
  body('name').trim().notEmpty().withMessage('Branch name is required'),
  body('code')
    .trim()
    .notEmpty()
    .withMessage('Branch code is required')
    .matches(/^[A-Za-z0-9_-]+$/),
  body('city').optional({ nullable: true, checkFalsy: true }).trim(),
];

const updateBranchValidation = [
  body('name').optional().trim().isLength({ min: 2, max: 150 }),
  body('city').optional({ nullable: true }).trim(),
];

const branchStatusValidation = [
  body('status').notEmpty().isIn(Object.values(ENTITY_STATUS)),
];

router.use(authenticateUser, resolveTenant, validateTenantOwnership);

router.post(
  '/',
  authorizePermission('branch.create'),
  createBranchValidation,
  validateRequest,
  branchController.createBranch
);

router.get('/', authorizePermission('branch.view'), branchController.listBranches);

router.get(
  '/:branchId',
  resolveBranch,
  validateBranchAccess,
  authorizePermission('branch.view'),
  branchController.getBranch
);

router.put(
  '/:branchId',
  resolveBranch,
  validateBranchAccess,
  authorizePermission('branch.update'),
  updateBranchValidation,
  validateRequest,
  branchController.updateBranch
);

router.patch(
  '/:branchId/status',
  resolveBranchWithOptions({ allowInactive: true }),
  validateBranchAccess,
  authorizePermission('branch.delete'),
  branchStatusValidation,
  validateRequest,
  branchController.updateBranch
);

export default router;
