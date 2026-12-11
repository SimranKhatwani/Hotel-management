import mongoose from 'mongoose';
import { MAINTENANCE_PRIORITY, MAINTENANCE_STATUS } from '../utils/constants.js';

const maintenanceRequestSchema = new mongoose.Schema(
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
    issue: {
      type: String,
      required: [true, 'Maintenance issue title is required'],
      trim: true,
    },
    description: {
      type: String,
      trim: true,
      default: '',
    },
    priority: {
      type: String,
      enum: Object.values(MAINTENANCE_PRIORITY),
      default: MAINTENANCE_PRIORITY.MEDIUM,
      required: true,
    },
    status: {
      type: String,
      enum: Object.values(MAINTENANCE_STATUS),
      default: MAINTENANCE_STATUS.OPEN,
      required: true,
      index: true,
    },
    markRoomUnderMaintenance: {
      type: Boolean,
      default: true,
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

maintenanceRequestSchema.index({ propertyId: 1, status: 1, priority: 1 });
maintenanceRequestSchema.index({ roomId: 1, status: 1, markRoomUnderMaintenance: 1 });

export const MaintenanceRequest = mongoose.model('MaintenanceRequest', maintenanceRequestSchema);
