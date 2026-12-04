import { Router } from 'express';
import { body } from 'express-validator';
import { authenticateUser } from '../../middleware/authenticate.js';
import { authorizePermission } from '../../middleware/authorize.js';
import { resolveBranch, validateBranchAccess } from '../../middleware/resolveBranch.js';
import { resolveTenant, validateTenantOwnership } from '../../middleware/resolveTenant.js';
import { validateRequest } from '../../middleware/validateRequest.js';
import { MAINTENANCE_PRIORITY, MAINTENANCE_STATUS } from '../../utils/constants.js';
import * as maintenanceController from './maintenance.controller.js';

const router = Router();

const createValidation = [
  body('roomId').notEmpty().withMessage('roomId is required'),
  body('issue').trim().notEmpty().withMessage('issue is required'),
  body('priority').optional().isIn(Object.values(MAINTENANCE_PRIORITY)),
  body('markRoomUnderMaintenance').optional().isBoolean(),
];

const statusValidation = [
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
router.get('/:id', authorizePermission('maintenance.view'), maintenanceController.getRequest);
router.put('/:id', authorizePermission('maintenance.manage'), maintenanceController.updateRequest);
router.patch(
  '/:id/status',
  authorizePermission('maintenance.manage'),
  statusValidation,
  validateRequest,
  maintenanceController.updateRequestStatus
);

export default router;
