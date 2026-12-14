import mongoose from 'mongoose';
import { ENTITY_STATUS } from '../utils/constants.js';

const propertySchema = new mongoose.Schema(
  {
    tenantId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Tenant',
      required: [true, 'Tenant ID is required'],
      index: true,
    },
    name: {
      type: String,
      required: [true, 'Branch name is required'],
      trim: true,
      maxlength: [150, 'Branch name must not exceed 150 characters'],
    },
    code: {
      type: String,
      required: [true, 'Branch code is required'],
      uppercase: true,
      trim: true,
    },
    hotelName: {
      type: String,
      trim: true,
      maxlength: [150, 'Hotel name must not exceed 150 characters'],
      default: null,
    },
    slug: {
      type: String,
      lowercase: true,
      trim: true,
      unique: true,
      sparse: true,
    },
    description: {
      type: String,
      trim: true,
      default: '',
    },
    email: {
      type: String,
      lowercase: true,
      trim: true,
      default: null,
    },
    phone: {
      type: String,
      trim: true,
      default: null,
    },
    address: {
      type: String,
      trim: true,
      default: null,
    },
    city: {
      type: String,
      trim: true,
      default: null,
      index: true,
    },
    state: {
      type: String,
      trim: true,
      default: null,
    },
    country: {
      type: String,
      trim: true,
      default: 'India',
    },
    pincode: {
      type: String,
      trim: true,
      default: null,
    },
    GSTIN: {
      type: String,
      uppercase: true,
      trim: true,
      default: null,
    },
    gstRate: {
      type: Number,
      min: [0, 'GST rate cannot be negative'],
      max: [28, 'GST rate cannot exceed 28%'],
      default: 12,
    },
    checkInTime: {
      type: String,
      trim: true,
      default: '14:00',
    },
    checkOutTime: {
      type: String,
      trim: true,
      default: '11:00',
    },
    roomServiceSettings: {
      enabled: { type: Boolean, default: true },
      startTime: { type: String, trim: true, default: '00:00' },
      endTime: { type: String, trim: true, default: '23:59' },
      minOrderAmount: { type: Number, min: 0, default: 0 },
      serviceChargeRate: { type: Number, min: 0, max: 30, default: 0 },
    },
    amenities: {
      type: [String],
      default: [],
    },
    policies: {
      type: [String],
      default: [],
    },
    images: {
      type: [String],
      default: [],
    },
    isPublished: {
      type: Boolean,
      default: false,
      index: true,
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

propertySchema.index({ tenantId: 1, code: 1 }, { unique: true });
propertySchema.index({ status: 1, isPublished: 1, createdAt: -1 });

propertySchema.pre('save', function ensureHotelDefaults() {
  if (!this.hotelName) {
    this.hotelName = this.name;
  }
  if (!this.slug && this.name && this.code) {
    const base = `${this.name}-${this.code}-${this.tenantId.toString().slice(-4)}`
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    this.slug = base;
  }
});

export const Property = mongoose.model('Property', propertySchema);
