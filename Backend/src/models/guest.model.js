import mongoose from 'mongoose';
import { ENTITY_STATUS, GUEST_ID_TYPES } from '../utils/constants.js';

const guestSchema = new mongoose.Schema(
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
      default: null,
      index: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    name: {
      type: String,
      required: [true, 'Guest name is required'],
      trim: true,
      maxlength: [120, 'Guest name must not exceed 120 characters'],
    },
    email: {
      type: String,
      lowercase: true,
      trim: true,
      default: null,
    },
    phone: {
      type: String,
      trim: true,
      required: [true, 'Guest phone is required'],
    },
    idType: {
      type: String,
      enum: Object.values(GUEST_ID_TYPES),
      default: GUEST_ID_TYPES.OTHER,
    },
    idNumber: {
      type: String,
      trim: true,
      default: null,
    },
    preferences: {
      type: [String],
      default: [],
    },
    notes: {
      type: String,
      trim: true,
      default: '',
    },
    isVIP: {
      type: Boolean,
      default: false,
      index: true,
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

guestSchema.index({ tenantId: 1, phone: 1 });
guestSchema.index({ tenantId: 1, email: 1 });

export const Guest = mongoose.model('Guest', guestSchema);
