import mongoose from 'mongoose';
import { ENTITY_STATUS } from '../utils/constants.js';
import { MENU_SECTIONS } from './menuCategory.model.js';

const diningTableSchema = new mongoose.Schema(
  {
    tenantId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Tenant',
      required: true,
    },
    propertyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Property',
      required: true,
    },
    section: {
      type: String,
      enum: MENU_SECTIONS,
      required: true,
      default: 'DINING',
    },
    tableNumber: {
      type: String,
      required: [true, 'Table number is required'],
      trim: true,
      maxlength: 30,
    },
    tableName: {
      type: String,
      trim: true,
      maxlength: 80,
      default: '',
    },
    capacity: {
      type: Number,
      required: true,
      min: 1,
      max: 30,
      default: 4,
    },
    locationLabel: {
      type: String,
      trim: true,
      maxlength: 120,
      default: '',
    },
    isAvailable: {
      type: Boolean,
      default: true,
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

diningTableSchema.index(
  { propertyId: 1, section: 1, tableNumber: 1 },
  { unique: true }
);
diningTableSchema.index({ tenantId: 1, propertyId: 1, section: 1, status: 1 });

export const DiningTable = mongoose.model('DiningTable', diningTableSchema);
