import mongoose from 'mongoose';
import { ENTITY_STATUS } from '../utils/constants.js';

const roomCategorySchema = new mongoose.Schema(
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
    name: {
      type: String,
      required: [true, 'Category name is required'],
      trim: true,
      maxlength: [100, 'Category name must not exceed 100 characters'],
    },
    description: {
      type: String,
      trim: true,
      default: '',
    },
    basePrice: {
      type: Number,
      required: [true, 'Base price is required'],
      min: [0, 'Base price cannot be negative'],
    },
    breakfastPrice: {
      type: Number,
      min: [0, 'Breakfast price cannot be negative'],
      default: 600,
    },
    maxOccupancy: {
      type: Number,
      required: [true, 'Max occupancy is required'],
      min: [1, 'Max occupancy must be at least 1'],
    },
    bedConfiguration: {
      type: String,
      trim: true,
      default: '1 Queen Bed',
    },
    amenities: {
      type: [String],
      default: [],
    },
    images: {
      type: [String],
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

roomCategorySchema.index({ propertyId: 1, name: 1 }, { unique: true });

export const RoomCategory = mongoose.model('RoomCategory', roomCategorySchema);
