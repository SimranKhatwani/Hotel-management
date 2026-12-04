import { Router } from 'express';
import { body, param } from 'express-validator';
import { authenticateUser } from '../../middleware/authenticate.js';
import { authorizePermission } from '../../middleware/authorize.js';
import { resolveBranch, validateBranchAccess } from '../../middleware/resolveBranch.js';
import { resolveTenant, validateTenantOwnership } from '../../middleware/resolveTenant.js';
import { rejectUnknownFields, validateRequest } from '../../middleware/validateRequest.js';
import { MAINTENANCE_PRIORITY, MAINTENANCE_STATUS } from '../../utils/constants.js';
import * as maintenanceController from './maintenance.controller.js';

const router = Router();

const requestIdValidation = [
  param('id').isMongoId().withMessage('Invalid maintenance request ID format'),
];

const createValidation = [
  body('roomId').notEmpty().withMessage('roomId is required').isMongoId().withMessage('Invalid roomId format'),
  body('issue').trim().notEmpty().withMessage('issue is required').isLength({ max: 200 }),
  body('description').optional({ nullable: true }).isString().trim().isLength({ max: 1000 }),
  body('priority').optional().isIn(Object.values(MAINTENANCE_PRIORITY)),
  body('markRoomUnderMaintenance').optional().isBoolean(),
  body('staffId').optional({ nullable: true }).isMongoId().withMessage('Invalid staffId format'),
];

const updateRequestValidation = [
  ...requestIdValidation,
  body('staffId').optional({ nullable: true }).isMongoId().withMessage('Invalid staffId format'),
  body('issue').optional().isString().trim().notEmpty().isLength({ max: 200 }),
  body('description').optional({ nullable: true }).isString().trim().isLength({ max: 1000 }),
  body('priority').optional().isIn(Object.values(MAINTENANCE_PRIORITY)),
];

const statusValidation = [
  ...requestIdValidation,
  body('status').isIn(Object.values(MAINTENANCE_STATUS)),
];

router.use(authenticateUser, resolveTenant, validateTenantOwnership);

router.post(
  '/',
  resolveBranch,
  validateBranchAccess,
  authorizePermission('maintenance.manage'),
  createValidation,
  validateRequest,
  maintenanceController.createRequest
);
router.get('/', authorizePermission('maintenance.view'), maintenanceController.getRequests);
router.get(
  '/:id',
  authorizePermission('maintenance.view'),
  requestIdValidation,
  validateRequest,
  maintenanceController.getRequest
);
router.put(
  '/:id',
  authorizePermission('maintenance.manage'),
  updateRequestValidation,
  validateRequest,
  rejectUnknownFields(['staffId', 'issue', 'description', 'priority']),
  maintenanceController.updateRequest
);
router.patch(
  '/:id/status',
  authorizePermission('maintenance.manage'),
  statusValidation,
  validateRequest,
  maintenanceController.updateRequestStatus
);

export default router;
