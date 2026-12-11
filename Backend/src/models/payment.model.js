import mongoose from 'mongoose';
import { PAYMENT_METHODS, PAYMENT_STATUS, PAYMENT_TYPES } from '../utils/constants.js';

const paymentSchema = new mongoose.Schema(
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
      index: true,
    },
    bookingId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Booking',
      required: true,
      index: true,
    },
    amount: {
      type: Number,
      required: true,
      min: [0.01, 'Payment amount must be greater than zero'],
    },
    currency: {
      type: String,
      uppercase: true,
      trim: true,
      default: 'INR',
    },
    webhookEventId: {
      type: String,
      default: null,
      trim: true,
    },
    refundedAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    method: {
      type: String,
      enum: Object.values(PAYMENT_METHODS),
      required: true,
    },
    status: {
      type: String,
      enum: Object.values(PAYMENT_STATUS),
      default: PAYMENT_STATUS.PENDING,
      required: true,
      index: true,
    },
    transactionId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    paymentType: {
      type: String,
      enum: Object.values(PAYMENT_TYPES),
      default: PAYMENT_TYPES.FULL,
      required: true,
    },
    parentPaymentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Payment',
      default: null,
    },
    gatewayProvider: {
      type: String,
      default: 'MOCK_GATEWAY',
    },
    failureReason: {
      type: String,
      default: null,
    },
    notes: {
      type: String,
      trim: true,
      default: '',
    },
    paidAt: {
      type: Date,
      default: null,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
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

paymentSchema.index({ tenantId: 1, propertyId: 1, bookingId: 1, status: 1 });
paymentSchema.index({ parentPaymentId: 1, paymentType: 1, status: 1 });

// Prevent arbitrary deletion of financial payment history
paymentSchema.pre(['deleteOne', 'deleteMany', 'findOneAndDelete'], function blockPaymentDelete() {
  throw new Error('Historical payment transactions cannot be deleted.');
});

export const Payment = mongoose.model('Payment', paymentSchema);
