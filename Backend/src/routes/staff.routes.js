import { Router } from 'express';
import { body } from 'express-validator';
import { authenticateUser } from '../middleware/authenticate.js';
import { authorizePermission } from '../middleware/authorize.js';
import { resolveTenant, validateTenantOwnership } from '../middleware/resolveTenant.js';
import { validateRequest } from '../middleware/validateRequest.js';
import { MEMBERSHIP_STATUS } from '../utils/constants.js';
import * as staffController from '../controllers/staff.controller.js';

const router = Router();

const createStaffValidation = [
  body('name').trim().notEmpty().withMessage('Name is required').isLength({ min: 2, max: 100 }),
  body('email').trim().notEmpty().withMessage('Email is required').isEmail().normalizeEmail(),
  body('password').optional().isLength({ min: 8, max: 128 }),
  body('phone').optional({ nullable: true, checkFalsy: true }).trim().matches(/^\d{10}$/).withMessage('Phone number must contain exactly 10 digits'),
  body('roleId').notEmpty().withMessage('roleId is required'),
  body('branchIds').optional().isArray().withMessage('branchIds must be an array'),
];

const updateStaffValidation = [
  body('name').optional().trim().isLength({ min: 2, max: 100 }),
  body('phone').optional({ nullable: true, checkFalsy: true }).trim().matches(/^\d{10}$/).withMessage('Phone number must contain exactly 10 digits'),
  body('roleId').optional().notEmpty(),
];

const updateStatusValidation = [
  body('status')
    .notEmpty()
    .isIn(Object.values(MEMBERSHIP_STATUS))
    .withMessage(`status must be one of: ${Object.values(MEMBERSHIP_STATUS).join(', ')}`),
];

const branchAssignmentValidation = [
  body().custom((value) => {
    if (!value.propertyId && (!Array.isArray(value.propertyIds) || value.propertyIds.length === 0)) {
      throw new Error('Either propertyId or a non-empty propertyIds array is required');
    }
    return true;
  }),
];

const updateModulesValidation = [
  body('allowedModules').custom((value) => {
    if (value === null) return true;
    if (!Array.isArray(value) || value.some((item) => typeof item !== 'string')) {
      throw new Error('allowedModules must be an array of module keys or null');
    }
    return true;
  }),
];

router.use(authenticateUser, resolveTenant, validateTenantOwnership);

router.get('/', authorizePermission('staff.view'), staffController.listStaff);
router.get('/modules', authorizePermission('staff.view'), staffController.getStaffModules);
router.post('/', authorizePermission('staff.create'), createStaffValidation, validateRequest, staffController.createStaff);
router.get('/:id', authorizePermission('staff.view'), staffController.getStaff);
router.put('/:id', authorizePermission('staff.update'), updateStaffValidation, validateRequest, staffController.updateStaff);
router.put(
  '/:id/modules',
  authorizePermission('staff.update'),
  updateModulesValidation,
  validateRequest,
  staffController.updateStaffModules
);
router.patch(
  '/:id/status',
  authorizePermission('staff.update'),
  updateStatusValidation,
  validateRequest,
  staffController.updateStaffStatus
);

router.post(
  '/:id/branch-assignments',
  authorizePermission('staff.update'),
  branchAssignmentValidation,
  validateRequest,
  staffController.addBranchAssignments
);
router.get('/:id/branch-assignments', authorizePermission('staff.view'), staffController.getBranchAssignments);
router.delete(
  '/:id/branch-assignments/:assignmentId',
  authorizePermission('staff.update'),
  staffController.deleteBranchAssignment
);

export default router;
