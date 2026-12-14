import { Router } from 'express';
import { body, param, query } from 'express-validator';
import { authenticateUser } from '../middleware/authenticate.js';
import { authorizePermission } from '../middleware/authorize.js';
import { parseImageUploads } from '../middleware/imageUploads.js';
import { resolveBranch, validateBranchAccess } from '../middleware/resolveBranch.js';
import { resolveTenant, validateTenantOwnership } from '../middleware/resolveTenant.js';
import { validateRequest } from '../middleware/validateRequest.js';
import { MENU_SECTIONS } from '../models/menuCategory.model.js';
import { MENU_FOOD_TYPES, MENU_SPICE_LEVELS } from '../models/menuItem.model.js';
import { ENTITY_STATUS } from '../utils/constants.js';
import * as menuController from '../controllers/menu.controller.js';
import * as websiteContentController from '../controllers/websiteContent.controller.js';

const router = Router();

const categoryIdValidation = [param('id').isMongoId().withMessage('Invalid menu category ID.')];
const itemIdValidation = [param('id').isMongoId().withMessage('Invalid menu item ID.')];
const categoryCreateValidation = [
  body('section').isIn(MENU_SECTIONS),
  body('name').trim().notEmpty().isLength({ max: 100 }),
  body('description').optional().isString().isLength({ max: 500 }),
  body('displayOrder').optional().isInt({ min: 0, max: 100000 }),
];
const categoryUpdateValidation = [
  body('name').optional().trim().notEmpty().isLength({ max: 100 }),
  body('description').optional().isString().isLength({ max: 500 }),
  body('displayOrder').optional().isInt({ min: 0, max: 100000 }),
  body('status').optional().isIn(Object.values(ENTITY_STATUS)),
];
const servingOptionValidation = [
  body('servingOptions').isArray({ min: 1, max: 20 }),
  body('servingOptions.*.name').trim().notEmpty().isLength({ max: 80 }),
  body('servingOptions.*.price').isFloat({ min: 0 }),
  body('servingOptions.*.isDefault').optional().isBoolean(),
  body('servingOptions.*.isAvailable').optional().isBoolean(),
  body('servingOptions.*.displayOrder').optional().isInt({ min: 0, max: 100000 }),
];
const customizationValidation = [
  body('customizationGroups').optional().isArray({ max: 30 }),
  body('customizationGroups.*.name').optional().trim().notEmpty().isLength({ max: 100 }),
  body('customizationGroups.*.options').optional().isArray({ max: 50 }),
  body('customizationGroups.*.options.*.name').optional().trim().notEmpty().isLength({ max: 100 }),
  body('customizationGroups.*.options.*.additionalPrice').optional().isFloat({ min: 0 }),
];
const menuItemCreateValidation = [
  body('section').isIn(MENU_SECTIONS),
  body('categoryId').isMongoId(),
  body('name').trim().notEmpty().isLength({ max: 160 }),
  body('shortDescription').optional().isString().isLength({ max: 500 }),
  body('description').optional().isString().isLength({ max: 5000 }),
  body('cuisineType').optional().isString().isLength({ max: 120 }),
  body('foodType').optional().isIn(MENU_FOOD_TYPES),
  body('imageUrl').optional().isString().isLength({ max: 1000 }),
  body('ingredients').optional().isArray({ max: 100 }),
  body('ingredients.*').optional().isString().trim().notEmpty().isLength({ max: 100 }),
  body('allergens').optional().isArray({ max: 100 }),
  body('allergens.*').optional().isString().trim().notEmpty().isLength({ max: 100 }),
  body('preparationTimeMinutes').optional({ nullable: true }).isInt({ min: 0, max: 1440 }),
  body('spicyLevel').optional().isIn(MENU_SPICE_LEVELS),
  body('isChefSpecial').optional().isBoolean(),
  body('isRecommended').optional().isBoolean(),
  body('isNewItem').optional().isBoolean(),
  body('allowSpecialInstructions').optional().isBoolean(),
  body('isAvailable').optional().isBoolean(),
  body('roomServiceAvailable').optional().isBoolean(),
  body('mealPeriod').optional().isIn(['ALL_DAY', 'BREAKFAST', 'LUNCH', 'HIGH_TEA', 'DINNER', 'LATE_NIGHT']),
  body('availableFrom').optional().isString().trim().isLength({ max: 10 }),
  body('availableTo').optional().isString().trim().isLength({ max: 10 }),
  body('isPublished').optional().isBoolean(),
  body('displayOrder').optional().isInt({ min: 0, max: 100000 }),
  ...servingOptionValidation,
  ...customizationValidation,
];
const menuItemUpdateValidation = [
  body('section').optional().isIn(MENU_SECTIONS),
  body('categoryId').optional().isMongoId(),
  body('name').optional().trim().notEmpty().isLength({ max: 160 }),
  body('shortDescription').optional().isString().isLength({ max: 500 }),
  body('description').optional().isString().isLength({ max: 5000 }),
  body('cuisineType').optional().isString().isLength({ max: 120 }),
  body('foodType').optional().isIn(MENU_FOOD_TYPES),
  body('imageUrl').optional().isString().isLength({ max: 1000 }),
  body('ingredients').optional().isArray({ max: 100 }),
  body('ingredients.*').optional().isString().trim().notEmpty().isLength({ max: 100 }),
  body('allergens').optional().isArray({ max: 100 }),
  body('allergens.*').optional().isString().trim().notEmpty().isLength({ max: 100 }),
  body('preparationTimeMinutes').optional({ nullable: true }).isInt({ min: 0, max: 1440 }),
  body('spicyLevel').optional().isIn(MENU_SPICE_LEVELS),
  body('isChefSpecial').optional().isBoolean(),
  body('isRecommended').optional().isBoolean(),
  body('isNewItem').optional().isBoolean(),
  body('allowSpecialInstructions').optional().isBoolean(),
  body('isAvailable').optional().isBoolean(),
  body('roomServiceAvailable').optional().isBoolean(),
  body('mealPeriod').optional().isIn(['ALL_DAY', 'BREAKFAST', 'LUNCH', 'HIGH_TEA', 'DINNER', 'LATE_NIGHT']),
  body('availableFrom').optional().isString().trim().isLength({ max: 10 }),
  body('availableTo').optional().isString().trim().isLength({ max: 10 }),
  body('isPublished').optional().isBoolean(),
  body('displayOrder').optional().isInt({ min: 0, max: 100000 }),
  body('servingOptions').optional().isArray({ min: 1, max: 20 }),
  body('servingOptions.*.name').optional().trim().notEmpty().isLength({ max: 80 }),
  body('servingOptions.*.price').optional().isFloat({ min: 0 }),
  body('servingOptions.*.isDefault').optional().isBoolean(),
  body('servingOptions.*.isAvailable').optional().isBoolean(),
  body('servingOptions.*.displayOrder').optional().isInt({ min: 0, max: 100000 }),
  ...customizationValidation,
  body('status').optional().isIn(Object.values(ENTITY_STATUS)),
];

router.use(authenticateUser, resolveTenant, validateTenantOwnership);

router.get(
  '/categories',
  authorizePermission('service.view'),
  query('section').optional().isIn(MENU_SECTIONS),
  query('status').optional().isIn(['ACTIVE', 'INACTIVE', 'ALL']),
  validateRequest,
  menuController.getCategories
);
router.post(
  '/uploads',
  resolveBranch,
  validateBranchAccess,
  authorizePermission('service.manage'),
  parseImageUploads,
  websiteContentController.uploadWebsiteAssets
);
router.post(
  '/categories',
  resolveBranch,
  validateBranchAccess,
  authorizePermission('service.manage'),
  categoryCreateValidation,
  validateRequest,
  menuController.createCategory
);
router.put(
  '/categories/:id',
  authorizePermission('service.manage'),
  categoryIdValidation,
  categoryUpdateValidation,
  validateRequest,
  menuController.updateCategory
);
router.delete(
  '/categories/:id',
  authorizePermission('service.manage'),
  categoryIdValidation,
  validateRequest,
  menuController.archiveCategory
);

router.get(
  '/items',
  authorizePermission('service.view'),
  query('section').optional().isIn(MENU_SECTIONS),
  query('categoryId').optional().isMongoId(),
  query('status').optional().isIn(['ACTIVE', 'INACTIVE', 'ALL']),
  query('isPublished').optional().isBoolean(),
  query('includeArchived').optional().isBoolean(),
  query('search').optional().isString().trim().isLength({ max: 100 }),
  validateRequest,
  menuController.getItems
);
router.post(
  '/items',
  resolveBranch,
  validateBranchAccess,
  authorizePermission('service.manage'),
  menuItemCreateValidation,
  validateRequest,
  menuController.createItem
);
router.put(
  '/items/:id',
  authorizePermission('service.manage'),
  itemIdValidation,
  menuItemUpdateValidation,
  validateRequest,
  menuController.updateItem
);
router.delete(
  '/items/:id',
  authorizePermission('service.manage'),
  itemIdValidation,
  validateRequest,
  menuController.archiveItem
);
router.patch(
  '/items/:id/restore',
  authorizePermission('service.manage'),
  itemIdValidation,
  validateRequest,
  menuController.restoreItem
);

export default router;
