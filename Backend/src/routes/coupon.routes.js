import { Router } from 'express';
import { body } from 'express-validator';
import { authenticateUser } from '../middleware/authenticate.js';
import { authorizePermission } from '../middleware/authorize.js';
import { requireFeature } from '../middleware/requireFeature.js';
import { resolveTenant, validateTenantOwnership } from '../middleware/resolveTenant.js';
import { validateRequest } from '../middleware/validateRequest.js';
import {
  ACCOUNT_TYPES,
  COUPON_CONDITION_TYPES,
  COUPON_DISCOUNT_TYPES,
  ENTITY_STATUS,
} from '../utils/constants.js';
import * as couponController from '../controllers/coupon.controller.js';

const router = Router();

const enforceStaffCouponValidationScope = (req, res, next) => {
  if (req.user?.accountType === ACCOUNT_TYPES.TENANT_USER) {
    return validateTenantOwnership(req, res, (err) => {
      if (err) return next(err);
      return authorizePermission('coupon.view')(req, res, next);
    });
  }
  return next();
};

const createCouponValidation = [
  body('code').trim().notEmpty().withMessage('Coupon code is required').isLength({ min: 3, max: 40 }),
  body('title').optional({ nullable: true }).trim().isLength({ max: 120 }),
  body('discountType').isIn(Object.values(COUPON_DISCOUNT_TYPES)),
  body('discountValue').isFloat({ gt: 0 }),
  body('validFrom').isISO8601(),
  body('validUntil').isISO8601(),
  body('minimumBookingAmount').optional().isFloat({ min: 0 }),
  body('maximumDiscount').optional({ nullable: true }).isFloat({ min: 0 }),
  body('usageLimit').optional({ nullable: true }).isInt({ min: 1 }),
  body('conditionType').optional().isIn(Object.values(COUPON_CONDITION_TYPES)),
  body('perUserLimit').optional({ nullable: true }).isInt({ min: 1 }),
  body('applicableCategories').optional().isArray(),
];

const updateCouponValidation = [
  body('title').optional({ nullable: true }).trim().isLength({ max: 120 }),
  body('discountType').optional().isIn(Object.values(COUPON_DISCOUNT_TYPES)),
  body('discountValue').optional().isFloat({ gt: 0 }),
  body('validFrom').optional().isISO8601(),
  body('validUntil').optional().isISO8601(),
  body('minimumBookingAmount').optional().isFloat({ min: 0 }),
  body('maximumDiscount').optional({ nullable: true }).isFloat({ min: 0 }),
  body('usageLimit').optional({ nullable: true }).isInt({ min: 1 }),
  body('conditionType').optional().isIn(Object.values(COUPON_CONDITION_TYPES)),
  body('perUserLimit').optional({ nullable: true }).isInt({ min: 1 }),
  body('status').optional().isIn(Object.values(ENTITY_STATUS)),
];

const validateCouponPayload = [
  body('code').trim().notEmpty().withMessage('Coupon code is required'),
  body('bookingAmount').isFloat({ min: 0 }).withMessage('bookingAmount must be >= 0'),
  body('categoryIds').optional().isArray(),
  body('guestEmail').optional({ nullable: true, checkFalsy: true }).trim(),
  body('guestPhone').optional({ nullable: true, checkFalsy: true }).trim(),
];

router.use(authenticateUser, resolveTenant);

// Customers validate branch coupons derived from propertyId; tenant staff require tenant membership and permission
router.post(
  '/validate',
  enforceStaffCouponValidationScope,
  validateCouponPayload,
  validateRequest,
  couponController.validateCoupon
);

router.use(validateTenantOwnership, requireFeature('coupons'));

router.post('/', authorizePermission('coupon.manage'), createCouponValidation, validateRequest, couponController.createCoupon);
router.get('/', authorizePermission('coupon.view'), couponController.getCoupons);
router.get('/:id', authorizePermission('coupon.view'), couponController.getCoupon);
router.put('/:id', authorizePermission('coupon.manage'), updateCouponValidation, validateRequest, couponController.updateCoupon);
router.delete('/:id', authorizePermission('coupon.manage'), couponController.deleteCoupon);

export default router;
