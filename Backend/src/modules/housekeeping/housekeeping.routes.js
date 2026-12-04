import { Router } from 'express';
import { body } from 'express-validator';
import { authenticateUser } from '../../middleware/authenticate.js';
import { authorizePermission } from '../../middleware/authorize.js';
import { requireFeature } from '../../middleware/requireFeature.js';
import { resolveBranch, validateBranchAccess } from '../../middleware/resolveBranch.js';
import { resolveTenant, validateTenantOwnership } from '../../middleware/resolveTenant.js';
import { validateRequest } from '../../middleware/validateRequest.js';
import { HOUSEKEEPING_STATUS } from '../../utils/constants.js';
import * as housekeepingController from './housekeeping.controller.js';

const router = Router();

const createValidation = [
  body('roomId').notEmpty().withMessage('roomId is required'),
  body('taskType').optional().isString(),
  body('description').optional().isString(),
];

const statusValidation = [
  body('status').isIn(Object.values(HOUSEKEEPING_STATUS)),
  body('inspectionPassed').optional().isBoolean(),
];

router.use(authenticateUser, resolveTenant, validateTenantOwnership, requireFeature('housekeeping'));

router.post(
  '/tasks',
  resolveBranch,
  validateBranchAccess,
  authorizePermission('housekeeping.manage'),
  createValidation,
  validateRequest,
  housekeepingController.createTask
);

router.get('/tasks', authorizePermission('housekeeping.view'), housekeepingController.getTasks);
router.get('/tasks/:id', authorizePermission('housekeeping.view'), housekeepingController.getTask);
router.put('/tasks/:id', authorizePermission('housekeeping.manage'), housekeepingController.updateTask);
router.patch(
  '/tasks/:id/status',
  authorizePermission('housekeeping.manage'),
  statusValidation,
  validateRequest,
  housekeepingController.updateTaskStatus
);

export default router;
