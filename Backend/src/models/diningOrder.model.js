import mongoose from 'mongoose';
import { MENU_SECTIONS } from './menuCategory.model.js';
import { MENU_FOOD_TYPES } from './menuItem.model.js';

export const DINING_ORDER_TYPES = Object.freeze({
  ROOM_SERVICE: 'ROOM_SERVICE',
  RESTAURANT: 'RESTAURANT',
});

export const DINING_ORDER_STATUS = Object.freeze({
  PENDING: 'PENDING',
  ACCEPTED: 'ACCEPTED',
  PREPARING: 'PREPARING',
  READY: 'READY',
  OUT_FOR_DELIVERY: 'OUT_FOR_DELIVERY',
  DELIVERED: 'DELIVERED',
  COMPLETED: 'COMPLETED',
  CANCELLED: 'CANCELLED',
});

export const DINING_PAYMENT_STATUS = Object.freeze({
  UNPAID: 'UNPAID',
  PAID: 'PAID',
  CHARGED_TO_ROOM: 'CHARGED_TO_ROOM',
  REFUNDED: 'REFUNDED',
});

const orderAddonSchema = new mongoose.Schema(
  {
    groupId: { type: mongoose.Schema.Types.ObjectId, default: null },
    groupName: { type: String, trim: true, default: '' },
    optionId: { type: mongoose.Schema.Types.ObjectId, default: null },
    name: { type: String, required: true, trim: true },
    additionalPrice: { type: Number, required: true, min: 0, default: 0 },
  },
  { _id: false }
);

const orderItemSnapshotSchema = new mongoose.Schema(
  {
    menuItemId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'MenuItem',
      required: true,
    },
    name: { type: String, required: true, trim: true },
    imageUrl: { type: String, trim: true, default: '' },
    foodType: { type: String, enum: MENU_FOOD_TYPES, default: 'VEGETARIAN' },
    section: { type: String, enum: MENU_SECTIONS, default: 'DINING' },
    servingOptionId: { type: mongoose.Schema.Types.ObjectId, default: null },
    servingName: { type: String, required: true, trim: true },
    unitPrice: { type: Number, required: true, min: 0 },
    addons: { type: [orderAddonSchema], default: [] },
    addonsTotalPerUnit: { type: Number, min: 0, default: 0 },
    quantity: { type: Number, required: true, min: 1 },
    lineSubtotal: { type: Number, required: true, min: 0 },
    specialInstructions: { type: String, trim: true, maxlength: 500, default: '' },
  },
  { _id: true }
);

const statusHistorySchema = new mongoose.Schema(
  {
    status: { type: String, enum: Object.values(DINING_ORDER_STATUS), required: true },
    changedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    changedByName: { type: String, trim: true, default: '' },
    changedAt: { type: Date, default: Date.now },
    note: { type: String, trim: true, maxlength: 500, default: '' },
  },
  { _id: false }
);

const diningOrderSchema = new mongoose.Schema(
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
    orderNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
    },
    orderType: {
      type: String,
      enum: Object.values(DINING_ORDER_TYPES),
      required: true,
    },
    section: {
      type: String,
      enum: [...MENU_SECTIONS, null],
      default: 'DINING',
    },
    // Room Service references (verified guest stay)
    bookingId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Booking',
      default: null,
    },
    guestId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Guest',
      default: null,
    },
    customerUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    roomId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Room',
      default: null,
    },
    roomNumber: {
      type: String,
      trim: true,
      default: '',
    },
    // Restaurant references
    tableId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'DiningTable',
      default: null,
    },
    tableNumber: {
      type: String,
      trim: true,
      default: '',
    },
    reservationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'TableReservation',
      default: null,
    },
    guestName: {
      type: String,
      trim: true,
      default: '',
    },
    items: {
      type: [orderItemSnapshotSchema],
      required: true,
      validate: {
        validator(items) {
          return Array.isArray(items) && items.length > 0;
        },
        message: 'Order must contain at least one dish.',
      },
    },
    specialInstructions: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: '',
    },
    subtotal: { type: Number, required: true, min: 0 },
    serviceChargeRate: { type: Number, min: 0, default: 0 },
    serviceChargeAmount: { type: Number, min: 0, default: 0 },
    taxRate: { type: Number, required: true, min: 0, default: 0.18 },
    taxAmount: { type: Number, required: true, min: 0 },
    totalAmount: { type: Number, required: true, min: 0 },
    billNumber: { type: String, trim: true, uppercase: true, default: '' },
    status: {
      type: String,
      enum: Object.values(DINING_ORDER_STATUS),
      default: DINING_ORDER_STATUS.PENDING,
      required: true,
    },
    statusHistory: { type: [statusHistorySchema], default: [] },
    paymentStatus: {
      type: String,
      enum: Object.values(DINING_PAYMENT_STATUS),
      default: DINING_PAYMENT_STATUS.UNPAID,
      required: true,
    },
    folioPosted: { type: Boolean, default: false },
    folioChargeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'FolioCharge',
      default: null,
    },
    billId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'RestaurantBill',
      default: null,
    },
    idempotencyKey: {
      type: String,
      trim: true,
      default: null,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    createdByName: {
      type: String,
      trim: true,
      default: '',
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

diningOrderSchema.index({ tenantId: 1, propertyId: 1, orderType: 1, createdAt: -1 });
diningOrderSchema.index({ customerUserId: 1, orderType: 1, createdAt: -1 });
diningOrderSchema.index({ bookingId: 1, orderType: 1 });
diningOrderSchema.index(
  { tenantId: 1, idempotencyKey: 1 },
  { unique: true, partialFilterExpression: { idempotencyKey: { $type: 'string', $ne: '' } } }
);

export const DiningOrder = mongoose.model('DiningOrder', diningOrderSchema);
