import mongoose from 'mongoose';
import { ENTITY_STATUS, FOLIO_CHARGE_TYPES } from '../utils/constants.js';

const hotelServiceSchema = new mongoose.Schema(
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
      required: [true, 'Service name is required'],
      trim: true,
      maxlength: [120, 'Service name must not exceed 120 characters'],
    },
    description: {
      type: String,
      trim: true,
      default: '',
    },
    price: {
      type: Number,
      required: true,
      min: [0, 'Service price cannot be negative'],
    },
    chargeType: {
      type: String,
      enum: Object.values(FOLIO_CHARGE_TYPES),
      default: FOLIO_CHARGE_TYPES.SERVICE,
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

hotelServiceSchema.index({ propertyId: 1, name: 1 }, { unique: true });

export const HotelService = mongoose.model('HotelService', hotelServiceSchema);
