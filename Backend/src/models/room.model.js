import mongoose from 'mongoose';
import { ROOM_STATUS } from '../utils/constants.js';

const roomSchema = new mongoose.Schema(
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
    roomNumber: {
      type: String,
      required: [true, 'Room number is required'],
      trim: true,
      maxlength: [20, 'Room number must not exceed 20 characters'],
    },
    floor: {
      type: String,
      trim: true,
      default: '1',
    },
    status: {
      type: String,
      enum: Object.values(ROOM_STATUS),
      default: ROOM_STATUS.AVAILABLE,
      required: true,
      index: true,
    },
    priceOverride: {
      type: Number,
      min: [0, 'Price override cannot be negative'],
      default: null,
    },
    description: {
      type: String,
      trim: true,
      default: '',
    },
    isDeleted: {
      type: Boolean,
      default: false,
      index: true,
    },
    bookingLockVersion: {
      type: Number,
      default: 0,
      select: false,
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

roomSchema.index(
  { propertyId: 1, roomNumber: 1 },
  { unique: true, partialFilterExpression: { isDeleted: false } }
);
roomSchema.index({ propertyId: 1, isDeleted: 1, status: 1, roomNumber: 1 });

export const Room = mongoose.model('Room', roomSchema);
