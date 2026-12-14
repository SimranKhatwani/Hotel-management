import mongoose from 'mongoose';
import { MENU_SECTIONS } from './menuCategory.model.js';
import { DINING_PAYMENT_STATUS } from './diningOrder.model.js';

export const RESTAURANT_BILL_METHODS = Object.freeze([
  'CASH',
  'UPI',
  'CREDIT_CARD',
  'DEBIT_CARD',
  'ROOM_CHARGE',
]);

const billLineItemSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    servingName: { type: String, required: true, trim: true },
    addons: { type: [String], default: [] },
    quantity: { type: Number, required: true, min: 1 },
    unitPrice: { type: Number, required: true, min: 0 },
    addonsTotalPerUnit: { type: Number, min: 0, default: 0 },
    lineSubtotal: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const restaurantBillSchema = new mongoose.Schema(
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
    billNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
    },
    orderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'DiningOrder',
      required: true,
      unique: true,
    },
    orderNumber: {
      type: String,
      required: true,
      trim: true,
    },
    section: {
      type: String,
      enum: MENU_SECTIONS,
      required: true,
    },
    tableNumber: {
      type: String,
      required: true,
      trim: true,
    },
    guestName: {
      type: String,
      trim: true,
      default: 'Walk-in Guest',
    },
    bookingId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Booking',
      default: null,
    },
    items: { type: [billLineItemSchema], default: [] },
    subtotal: { type: Number, required: true, min: 0 },
    taxRate: { type: Number, required: true, min: 0, default: 0.18 },
    taxAmount: { type: Number, required: true, min: 0 },
    totalAmount: { type: Number, required: true, min: 0 },
    paymentStatus: {
      type: String,
      enum: Object.values(DINING_PAYMENT_STATUS),
      default: DINING_PAYMENT_STATUS.UNPAID,
      required: true,
    },
    paymentMethod: {
      type: String,
      enum: [...RESTAURANT_BILL_METHODS, null],
      default: null,
    },
    paidAmount: { type: Number, min: 0, default: 0 },
    paidAt: { type: Date, default: null },
    collectedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    folioPosted: { type: Boolean, default: false },
    folioChargeId: { type: mongoose.Schema.Types.ObjectId, ref: 'FolioCharge', default: null },
    notes: { type: String, trim: true, maxlength: 500, default: '' },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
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

restaurantBillSchema.index({ tenantId: 1, propertyId: 1, createdAt: -1 });
restaurantBillSchema.index({ propertyId: 1, paymentStatus: 1 });

export const RestaurantBill = mongoose.model('RestaurantBill', restaurantBillSchema);
