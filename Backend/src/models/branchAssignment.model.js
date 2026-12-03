import mongoose from 'mongoose';
import { ENTITY_STATUS } from '../utils/constants.js';

const branchAssignmentSchema = new mongoose.Schema(
  {
    membershipId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'TenantMembership',
      required: [true, 'Membership ID is required'],
      index: true,
    },
    propertyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Property',
      required: [true, 'Property ID is required'],
      index: true,
    },
    assignedAt: {
      type: Date,
      default: Date.now,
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

branchAssignmentSchema.index({ membershipId: 1, propertyId: 1 }, { unique: true });

export const BranchAssignment = mongoose.model('BranchAssignment', branchAssignmentSchema);
