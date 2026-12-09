import { Router } from 'express';
import { body } from 'express-validator';
import { authenticateUser } from '../middleware/authenticate.js';
import { authorizePermission } from '../middleware/authorize.js';
import { resolveBranch, validateBranchAccess } from '../middleware/resolveBranch.js';
import { resolveTenant, validateTenantOwnership } from '../middleware/resolveTenant.js';
import { validateRequest } from '../middleware/validateRequest.js';
import { ENTITY_STATUS } from '../utils/constants.js';
import * as roomCategoryController from '../controllers/roomCategory.controller.js';

const router = Router();

const createCategoryValidation = [
  body('name').trim().notEmpty().withMessage('Category name is required').isLength({ min: 2, max: 100 }),
  body('basePrice').isFloat({ min: 0 }).withMessage('basePrice must be a non-negative number'),
  body('breakfastPrice').optional().isFloat({ min: 0 }).withMessage('breakfastPrice must be a non-negative number'),
  body('maxOccupancy').isInt({ min: 1 }).withMessage('maxOccupancy must be at least 1'),
  body('bedConfiguration').optional().isString(),
  body('amenities').optional().isArray(),
  body('images').optional().isArray(),
  body('totalRooms').optional().isInt({ min: 0, max: 500 }).withMessage('totalRooms must be between 0 and 500'),
];

const updateCategoryValidation = [
  body('name').optional().trim().isLength({ min: 2, max: 100 }),
  body('basePrice').optional().isFloat({ min: 0 }),
  body('breakfastPrice').optional().isFloat({ min: 0 }).withMessage('breakfastPrice must be a non-negative number'),
  body('maxOccupancy').optional().isInt({ min: 1 }),
  body('bedConfiguration').optional().isString(),
  body('amenities').optional().isArray(),
  body('images').optional().isArray(),
  body('status').optional().isIn(Object.values(ENTITY_STATUS)),
  body('totalRooms').optional().isInt({ min: 0, max: 500 }).withMessage('totalRooms must be between 0 and 500'),
];

router.use(authenticateUser, resolveTenant, validateTenantOwnership);

router.post(
  '/',
  resolveBranch,
  validateBranchAccess,
  authorizePermission('room.create'),
  createCategoryValidation,
  validateRequest,
  roomCategoryController.createRoomCategory
);

router.get('/', authorizePermission('room.view'), roomCategoryController.getRoomCategories);
router.get('/:id', authorizePermission('room.view'), roomCategoryController.getRoomCategory);
router.put(
  '/:id',
  authorizePermission('room.update'),
  updateCategoryValidation,
  validateRequest,
  roomCategoryController.updateRoomCategory
);
router.delete('/:id', authorizePermission('room.delete'), roomCategoryController.deleteRoomCategory);

export default router;
