import { Router } from 'express';
import { body } from 'express-validator';
import { authenticateUser } from '../../middleware/authenticate.js';
import { authorizePermission } from '../../middleware/authorize.js';
import { resolveBranch, validateBranchAccess } from '../../middleware/resolveBranch.js';
import { resolveTenant, validateTenantOwnership } from '../../middleware/resolveTenant.js';
import { validateRequest } from '../../middleware/validateRequest.js';
import { ROOM_STATUS } from '../../utils/constants.js';
import * as roomController from './room.controller.js';

const router = Router();

const createRoomValidation = [
  body('categoryId').notEmpty().withMessage('categoryId is required'),
  body('roomNumber').trim().notEmpty().withMessage('roomNumber is required').isLength({ max: 20 }),
  body('floor').optional().trim(),
  body('priceOverride').optional({ nullable: true }).isFloat({ min: 0 }),
  body('status').optional().isIn(Object.values(ROOM_STATUS)),
];

const updateRoomValidation = [
  body('categoryId').optional().notEmpty(),
  body('roomNumber').optional().trim().notEmpty().isLength({ max: 20 }),
  body('floor').optional().trim(),
  body('priceOverride').optional({ nullable: true }).isFloat({ min: 0 }),
  body('description').optional().isString(),
];

const statusValidation = [
  body('status')
    .notEmpty()
    .isIn(Object.values(ROOM_STATUS))
    .withMessage(`status must be one of: ${Object.values(ROOM_STATUS).join(', ')}`),
];

router.use(authenticateUser, resolveTenant, validateTenantOwnership);

router.post(
  '/',
  resolveBranch,
  validateBranchAccess,
  authorizePermission('room.create'),
  createRoomValidation,
  validateRequest,
  roomController.createRoom
);

router.get('/', authorizePermission('room.view'), roomController.getRooms);
router.get('/:id', authorizePermission('room.view'), roomController.getRoom);
router.put(
  '/:id',
  authorizePermission('room.update'),
  updateRoomValidation,
  validateRequest,
  roomController.updateRoom
);
router.patch(
  '/:id/status',
  authorizePermission('room.update'),
  statusValidation,
  validateRequest,
  roomController.updateRoomStatus
);
router.delete('/:id', authorizePermission('room.delete'), roomController.deleteRoom);

export default router;
