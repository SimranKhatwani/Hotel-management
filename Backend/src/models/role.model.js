import mongoose from 'mongoose';
import { ENTITY_STATUS, ROLE_SCOPES } from '../utils/constants.js';

const roleSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Role name is required'],
      trim: true,
      maxlength: [80, 'Role name must not exceed 80 characters'],
    },
    code: {
      type: String,
      required: [true, 'Role code is required'],
      uppercase: true,
      trim: true,
      maxlength: [60, 'Role code must not exceed 60 characters'],
    },
    description: {
      type: String,
      trim: true,
      default: '',
    },
    scope: {
      type: String,
      enum: Object.values(ROLE_SCOPES),
      required: [true, 'Role scope is required'],
      index: true,
    },
    isSystemRole: {
      type: Boolean,
      default: false,
      index: true,
    },
    tenantId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Tenant',
      default: null,
      index: true,
    },
    status: {
      type: String,
      enum: Object.values(ENTITY_STATUS),
      default: ENTITY_STATUS.ACTIVE,
      required: true,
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

roleSchema.index({ code: 1, tenantId: 1 }, { unique: true });

export const Role = mongoose.model('Role', roleSchema);
