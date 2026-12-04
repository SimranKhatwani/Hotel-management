import { Router } from 'express';
import { body, param } from 'express-validator';
import { authenticateUser } from '../../middleware/authenticate.js';
import { authorizePermission } from '../../middleware/authorize.js';
import { requireFeature } from '../../middleware/requireFeature.js';
import { resolveBranch, validateBranchAccess } from '../../middleware/resolveBranch.js';
import { resolveTenant, validateTenantOwnership } from '../../middleware/resolveTenant.js';
import { rejectUnknownFields, validateRequest } from '../../middleware/validateRequest.js';
import { HOUSEKEEPING_STATUS } from '../../utils/constants.js';
import * as housekeepingController from './housekeeping.controller.js';

const router = Router();

const taskIdValidation = [
  param('id').isMongoId().withMessage('Invalid housekeeping task ID format'),
];

const createValidation = [
  body('roomId').notEmpty().withMessage('roomId is required').isMongoId().withMessage('Invalid roomId format'),
  body('taskType').optional().isString().trim().notEmpty().isLength({ max: 100 }),
  body('description').optional({ nullable: true }).isString().trim().isLength({ max: 500 }),
  body('staffId').optional({ nullable: true }).isMongoId().withMessage('Invalid staffId format'),
];

const updateTaskValidation = [
  ...taskIdValidation,
  body('staffId').optional({ nullable: true }).isMongoId().withMessage('Invalid staffId format'),
  body('taskType').optional().isString().trim().notEmpty().isLength({ max: 100 }),
  body('description').optional({ nullable: true }).isString().trim().isLength({ max: 500 }),
];

const statusValidation = [
  ...taskIdValidation,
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
router.get(
  '/tasks/:id',
  authorizePermission('housekeeping.view'),
  taskIdValidation,
  validateRequest,
  housekeepingController.getTask
);
router.put(
  '/tasks/:id',
  authorizePermission('housekeeping.manage'),
  updateTaskValidation,
  validateRequest,
  rejectUnknownFields(['staffId', 'taskType', 'description']),
  housekeepingController.updateTask
);
router.patch(
  '/tasks/:id/status',
  authorizePermission('housekeeping.manage'),
  statusValidation,
  validateRequest,
  housekeepingController.updateTaskStatus
);

export default router;
