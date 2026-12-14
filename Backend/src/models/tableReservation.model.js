import mongoose from 'mongoose';
import { MENU_SECTIONS } from './menuCategory.model.js';

export const TABLE_RESERVATION_STATUS = Object.freeze({
  PENDING: 'PENDING',
  APPROVED: 'APPROVED',
  SEATED: 'SEATED',
  COMPLETED: 'COMPLETED',
  CANCELLED: 'CANCELLED',
});

const tableReservationSchema = new mongoose.Schema(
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
    reservationNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    diningContentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'WebsiteContent',
      default: null,
    },
    section: {
      type: String,
      enum: MENU_SECTIONS,
      default: 'DINING',
    },
    tableId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'DiningTable',
      default: null,
    },
    tableNumber: {
      type: String,
      trim: true,
      maxlength: 30,
      default: '',
    },
    venueTitle: {
      type: String,
      required: true,
      trim: true,
      maxlength: 180,
    },
    venueLocation: {
      type: String,
      trim: true,
      maxlength: 180,
      default: '',
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    guestId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Guest',
      default: null,
    },
    guestName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    guestEmail: {
      type: String,
      lowercase: true,
      trim: true,
      default: '',
    },
    guestPhone: {
      type: String,
      required: true,
      trim: true,
      maxlength: 20,
    },
    reservationDate: {
      type: String,
      required: true,
      trim: true,
    },
    timeSlot: {
      type: String,
      required: true,
      trim: true,
      maxlength: 40,
    },
    partySize: {
      type: Number,
      required: true,
      min: 1,
      max: 30,
      default: 2,
    },
    seatingPreference: {
      type: String,
      trim: true,
      maxlength: 120,
      default: 'Courtyard Seating',
    },
    specialRequests: {
      type: String,
      trim: true,
      maxlength: 500,
      default: '',
    },
    status: {
      type: String,
      enum: Object.values(TABLE_RESERVATION_STATUS),
      default: TABLE_RESERVATION_STATUS.PENDING,
      required: true,
      index: true,
    },
    adminNote: {
      type: String,
      trim: true,
      maxlength: 500,
      default: '',
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    reviewedAt: {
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

tableReservationSchema.index({ tenantId: 1, propertyId: 1, reservationDate: -1, createdAt: -1 });
tableReservationSchema.index({ userId: 1, createdAt: -1 });

export const TableReservation = mongoose.model('TableReservation', tableReservationSchema);
