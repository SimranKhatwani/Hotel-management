import mongoose from 'mongoose';
import { BILLING_CYCLES, ENTITY_STATUS } from '../utils/constants.js';

const featuresSchema = new mongoose.Schema(
  {
    websiteCms: { type: Boolean, default: false },
    restaurantPos: { type: Boolean, default: false },
    advancedReports: { type: Boolean, default: false },
    coupons: { type: Boolean, default: false },
    housekeeping: { type: Boolean, default: true },
    multiRoleStaff: { type: Boolean, default: true },
    apiAccess: { type: Boolean, default: false },
  },
  { _id: false }
);

const subscriptionPlanSchema = new mongoose.Schema(
  {
    planName: {
      type: String,
      required: [true, 'Plan name is required'],
      unique: true,
      trim: true,
      maxlength: [100, 'Plan name must not exceed 100 characters'],
    },
    description: {
      type: String,
      trim: true,
      default: '',
    },
    price: {
      type: Number,
      required: [true, 'Price is required'],
      min: [0, 'Price cannot be negative'],
    },
    billingCycle: {
      type: String,
      enum: Object.values(BILLING_CYCLES),
      default: BILLING_CYCLES.MONTHLY,
      required: true,
    },
    branchLimit: {
      type: Number,
      required: [true, 'Branch limit is required'],
      min: [1, 'Branch limit must be at least 1'],
    },
    roomLimit: {
      type: Number,
      required: [true, 'Room limit is required'],
      min: [1, 'Room limit must be at least 1'],
    },
    staffLimit: {
      type: Number,
      required: [true, 'Staff limit is required'],
      min: [1, 'Staff limit must be at least 1'],
    },
    features: {
      type: featuresSchema,
      default: () => ({}),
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

export const SubscriptionPlan = mongoose.model('SubscriptionPlan', subscriptionPlanSchema);
