import mongoose from 'mongoose';

const paymentWebhookEventSchema = new mongoose.Schema(
  {
    provider: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
    },
    eventId: {
      type: String,
      required: true,
      trim: true,
    },
    eventType: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
    },
    transactionId: {
      type: String,
      default: null,
      trim: true,
    },
    bookingId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Booking',
      default: null,
    },
    paymentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Payment',
      default: null,
    },
    amount: {
      type: Number,
      default: null,
    },
    currency: {
      type: String,
      uppercase: true,
      default: null,
    },
    signatureValid: {
      type: Boolean,
      required: true,
      default: false,
    },
    processingStatus: {
      type: String,
      enum: ['PROCESSED', 'FAILED'],
      required: true,
    },
    errorMessage: {
      type: String,
      default: null,
    },
    processedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

paymentWebhookEventSchema.index({ provider: 1, eventId: 1 }, { unique: true });

export const PaymentWebhookEvent = mongoose.model(
  'PaymentWebhookEvent',
  paymentWebhookEventSchema
);
