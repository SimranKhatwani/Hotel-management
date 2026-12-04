import { Router } from 'express';
import { body } from 'express-validator';
import { authenticateUser } from '../../middleware/authenticate.js';
import { authorizePermission } from '../../middleware/authorize.js';
import { requireFeature } from '../../middleware/requireFeature.js';
import { resolveTenant, validateTenantOwnership } from '../../middleware/resolveTenant.js';
import { validateRequest } from '../../middleware/validateRequest.js';
import { COUPON_DISCOUNT_TYPES, ENTITY_STATUS } from '../../utils/constants.js';
import * as couponController from './coupon.controller.js';

const router = Router();

const createCouponValidation = [
  body('code').trim().notEmpty().withMessage('Coupon code is required').isLength({ min: 3, max: 40 }),
  body('discountType').isIn(Object.values(COUPON_DISCOUNT_TYPES)),
  body('discountValue').isFloat({ gt: 0 }),
  body('validFrom').isISO8601(),
  body('validUntil').isISO8601(),
  body('minimumBookingAmount').optional().isFloat({ min: 0 }),
  body('maximumDiscount').optional({ nullable: true }).isFloat({ min: 0 }),
  body('usageLimit').optional({ nullable: true }).isInt({ min: 1 }),
  body('applicableCategories').optional().isArray(),
];

const updateCouponValidation = [
  body('discountType').optional().isIn(Object.values(COUPON_DISCOUNT_TYPES)),
  body('discountValue').optional().isFloat({ gt: 0 }),
  body('validFrom').optional().isISO8601(),
  body('validUntil').optional().isISO8601(),
  body('status').optional().isIn(Object.values(ENTITY_STATUS)),
];

const validateCouponPayload = [
  body('code').trim().notEmpty().withMessage('Coupon code is required'),
  body('bookingAmount').isFloat({ min: 0 }).withMessage('bookingAmount must be >= 0'),
  body('categoryIds').optional().isArray(),
];

router.use(authenticateUser, resolveTenant);

// Customers and staff can validate coupons (tenant derived from propertyId for customers)
router.post('/validate', validateCouponPayload, validateRequest, couponController.validateCoupon);

router.use(validateTenantOwnership, requireFeature('coupons'));

router.post('/', authorizePermission('coupon.manage'), createCouponValidation, validateRequest, couponController.createCoupon);
router.get('/', authorizePermission('coupon.view'), couponController.getCoupons);
router.get('/:id', authorizePermission('coupon.view'), couponController.getCoupon);
router.put('/:id', authorizePermission('coupon.manage'), updateCouponValidation, validateRequest, couponController.updateCoupon);
router.delete('/:id', authorizePermission('coupon.manage'), couponController.deleteCoupon);

export default router;
