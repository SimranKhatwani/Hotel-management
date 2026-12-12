import mongoose from 'mongoose';
import { ENTITY_STATUS } from '../utils/constants.js';

export const MENU_SECTIONS = Object.freeze(['DINING', 'HIGH_TEA', 'POOLSIDE_DINING']);

const menuCategorySchema = new mongoose.Schema(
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
    section: {
      type: String,
      enum: MENU_SECTIONS,
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: [true, 'Menu category name is required'],
      trim: true,
      maxlength: [100, 'Menu category name must not exceed 100 characters'],
    },
    description: {
      type: String,
      trim: true,
      maxlength: 500,
      default: '',
    },
    displayOrder: {
      type: Number,
      min: 0,
      default: 0,
    },
    status: {
      type: String,
      enum: Object.values(ENTITY_STATUS),
      default: ENTITY_STATUS.ACTIVE,
      required: true,
      index: true,
    },
    isArchived: {
      type: Boolean,
      default: false,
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

menuCategorySchema.index(
  { propertyId: 1, section: 1, name: 1 },
  { unique: true, partialFilterExpression: { isArchived: false } }
);
menuCategorySchema.index({ tenantId: 1, propertyId: 1, section: 1, displayOrder: 1 });

export const MenuCategory = mongoose.model('MenuCategory', menuCategorySchema);
