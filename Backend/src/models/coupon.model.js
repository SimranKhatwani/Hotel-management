import mongoose from 'mongoose';
import { COUPON_CONDITION_TYPES, COUPON_DISCOUNT_TYPES, ENTITY_STATUS } from '../utils/constants.js';

const couponSchema = new mongoose.Schema(
  {
    tenantId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Tenant',
      required: true,
      index: true,
    },
    code: {
      type: String,
      required: [true, 'Coupon code is required'],
      uppercase: true,
      trim: true,
      maxlength: [40, 'Coupon code must not exceed 40 characters'],
    },
    title: {
      type: String,
      trim: true,
      default: '',
      maxlength: [120, 'Coupon title must not exceed 120 characters'],
    },
    discountType: {
      type: String,
      enum: Object.values(COUPON_DISCOUNT_TYPES),
      required: true,
    },
    discountValue: {
      type: Number,
      required: true,
      min: [0, 'Discount value cannot be negative'],
    },
    minimumBookingAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    maximumDiscount: {
      type: Number,
      default: null,
      min: 0,
    },
    validFrom: {
      type: Date,
      required: true,
    },
    validUntil: {
      type: Date,
      required: true,
    },
    usageLimit: {
      type: Number,
      default: null,
      min: 1,
    },
    conditionType: {
      type: String,
      enum: Object.values(COUPON_CONDITION_TYPES),
      default: COUPON_CONDITION_TYPES.NONE,
    },
    perUserLimit: {
      type: Number,
      default: null,
      min: 1,
    },
    usedCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    applicableCategories: {
      type: [mongoose.Schema.Types.ObjectId],
      ref: 'RoomCategory',
      default: [],
    },
    status: {
      type: String,
      enum: Object.values(ENTITY_STATUS),
      default: ENTITY_STATUS.ACTIVE,
      required: true,
      index: true,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        delete ret.__v;
        return ret;
      },
    },
  }
);

couponSchema.index({ tenantId: 1, code: 1 }, { unique: true });

export const Coupon = mongoose.model('Coupon', couponSchema);
