import mongoose from 'mongoose';
import { HOUSEKEEPING_STATUS } from '../utils/constants.js';

const housekeepingTaskSchema = new mongoose.Schema(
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
    },
    roomId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Room',
      required: true,
      index: true,
    },
    staffId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'TenantMembership',
      default: null,
      index: true,
    },
    taskType: {
      type: String,
      required: true,
      trim: true,
      default: 'CLEANING',
    },
    description: {
      type: String,
      trim: true,
      default: '',
    },
    status: {
      type: String,
      enum: Object.values(HOUSEKEEPING_STATUS),
      default: HOUSEKEEPING_STATUS.PENDING,
      required: true,
      index: true,
    },
    inspectionPassed: {
      type: Boolean,
      default: false,
    },
    inspectedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    assignedAt: {
      type: Date,
      default: null,
    },
    completedAt: {
      type: Date,
      default: null,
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

housekeepingTaskSchema.index({ propertyId: 1, status: 1, roomId: 1 });
housekeepingTaskSchema.index({ roomId: 1, status: 1 });

export const HousekeepingTask = mongoose.model('HousekeepingTask', housekeepingTaskSchema);
