import mongoose from 'mongoose';
import { FOLIO_CHARGE_TYPES } from '../utils/constants.js';

const folioChargeSchema = new mongoose.Schema(
  {
    folioId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Folio',
      required: true,
      index: true,
    },
    chargeType: {
      type: String,
      enum: Object.values(FOLIO_CHARGE_TYPES),
      required: true,
    },
    baseAmount: {
      type: Number,
      min: [0, 'Base amount cannot be negative'],
      default: 0,
    },
    taxAmount: {
      type: Number,
      min: [0, 'Tax amount cannot be negative'],
      default: 0,
    },
    amount: {
      type: Number,
      required: true,
      min: [0, 'Charge amount cannot be negative'],
    },
    description: {
      type: String,
      required: true,
      trim: true,
    },
    referenceId: {
      type: mongoose.Schema.Types.ObjectId,
      default: null,
    },
    createdAt: {
      type: Date,
      default: Date.now,
      immutable: true,
    },
  },
  {
    timestamps: false,
    toJSON: {
      transform(_doc, ret) {
        delete ret.__v;
        return ret;
      },
    },
  }
);

folioChargeSchema.pre(['deleteOne', 'deleteMany', 'findOneAndDelete'], function blockFolioChargeDelete() {
  throw new Error('Folio financial charge records cannot be deleted.');
});

export const FolioCharge = mongoose.model('FolioCharge', folioChargeSchema);
