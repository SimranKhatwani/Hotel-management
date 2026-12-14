import { Property } from '../models/index.js';
import { ApiError } from '../utils/apiError.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ACCOUNT_TYPES } from '../utils/constants.js';
import { isValidObjectId } from '../utils/rbacHelpers.js';
import * as couponService from '../services/coupon.service.js';

export const createCoupon = asyncHandler(async (req, res) => {
  const result = await couponService.createCoupon({ tenantId: req.tenant._id, payload: req.body });
  return sendSuccess(res, { statusCode: 201, message: 'Coupon created successfully', data: result });
});

export const getCoupons = asyncHandler(async (req, res) => {
  const result = await couponService.listCoupons({ tenantId: req.tenant._id, query: req.query });
  return sendSuccess(res, { statusCode: 200, message: 'Coupons fetched successfully', data: result });
});

export const getCoupon = asyncHandler(async (req, res) => {
  const result = await couponService.getCouponById({ couponId: req.params.id, tenantId: req.tenant._id });
  return sendSuccess(res, { statusCode: 200, message: 'Coupon fetched successfully', data: result });
});

export const updateCoupon = asyncHandler(async (req, res) => {
  const result = await couponService.updateCoupon({
    couponId: req.params.id,
    tenantId: req.tenant._id,
    payload: req.body,
  });
  return sendSuccess(res, { statusCode: 200, message: 'Coupon updated successfully', data: result });
});

export const deleteCoupon = asyncHandler(async (req, res) => {
  await couponService.deleteCoupon({ couponId: req.params.id, tenantId: req.tenant._id });
  return sendSuccess(res, { statusCode: 200, message: 'Coupon deactivated successfully', data: {} });
});

export const validateCoupon = asyncHandler(async (req, res) => {
  let tenantId = req.tenant?._id;
  if (!tenantId && req.user?.accountType === ACCOUNT_TYPES.CUSTOMER) {
    if (!req.body.propertyId || !isValidObjectId(req.body.propertyId)) {
      throw new ApiError(400, 'propertyId is required to validate a coupon.');
    }
    const property = await Property.findById(req.body.propertyId).lean();
    if (!property) throw new ApiError(404, 'Property not found.');
    tenantId = property.tenantId;
  }

  if (!tenantId) {
    throw new ApiError(400, 'Tenant context is required.');
  }

  const { coupon, discountAmount } = await couponService.validateAndCalculateCoupon({
    tenantId,
    code: req.body.code,
    bookingAmount: Number(req.body.bookingAmount),
    categoryIds: req.body.categoryIds || [],
    customerUserId: req.user?.accountType === ACCOUNT_TYPES.CUSTOMER ? req.user._id : null,
    guestEmail: req.body.guestEmail || (req.user?.accountType === ACCOUNT_TYPES.CUSTOMER ? req.user.email : null),
    guestPhone: req.body.guestPhone || (req.user?.accountType === ACCOUNT_TYPES.CUSTOMER ? req.user.phone : null),
  });

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Coupon is valid',
    data: {
      valid: true,
      code: coupon.code,
      title: coupon.title || `${coupon.code} Offer`,
      discountType: coupon.discountType,
      discountValue: coupon.discountValue,
      conditionType: coupon.conditionType || 'NONE',
      perUserLimit: coupon.perUserLimit ?? null,
      discountAmount,
    },
  });
});
