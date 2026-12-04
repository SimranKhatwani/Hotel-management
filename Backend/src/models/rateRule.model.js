import mongoose from 'mongoose';
import { ENTITY_STATUS, RATE_TYPES } from '../utils/constants.js';

const rateRuleSchema = new mongoose.Schema(
  {
    tenantId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Tenant',
      required: true,
      index: true,
    },
    propertyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Property',
      required: true,
      index: true,
    },
    categoryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'RoomCategory',
      required: true,
      index: true,
    },
    name: {
      type: String,
      trim: true,
      default: '',
    },
    startDate: {
      type: Date,
      required: true,
      index: true,
    },
    endDate: {
      type: Date,
      required: true,
      index: true,
    },
    price: {
      type: Number,
      required: true,
    },
    rateType: {
      type: String,
      enum: Object.values(RATE_TYPES),
      required: true,
      default: RATE_TYPES.FIXED,
    },
    daysOfWeek: {
      type: [Number],
      validate: {
        validator(days) {
          return days.every((d) => Number.isInteger(d) && d >= 0 && d <= 6);
        },
        message: 'daysOfWeek values must be integers between 0 (Sunday) and 6 (Saturday)',
      },
      default: [],
    },
    priority: {
      type: Number,
      default: 0,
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

rateRuleSchema.index({ propertyId: 1, categoryId: 1, status: 1, startDate: 1, endDate: 1 });

export const RateRule = mongoose.model('RateRule', rateRuleSchema);
