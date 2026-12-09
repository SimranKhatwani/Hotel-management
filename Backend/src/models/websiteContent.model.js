import mongoose from 'mongoose';
import { ENTITY_STATUS } from '../utils/constants.js';

export const WEBSITE_CONTENT_TYPES = Object.freeze([
  'DINING',
  'SPA',
  'EXPERIENCE',
  'OFFER',
  'PATRON_NOTE',
  'GALLERY',
  'BANNER',
  'PAGE',
]);

export const WEBSITE_CONTENT_FIELDS = Object.freeze([
  'type',
  'title',
  'subtitle',
  'category',
  'pageKey',
  'shortDescription',
  'description',
  'coverImage',
  'galleryImages',
  'ctaLabel',
  'ctaDestination',
  'displayOrder',
  'isPublished',
  'cuisineType',
  'openingHours',
  'location',
  'contact',
  'facilities',
  'menuInformation',
  'menuFileUrl',
  'treatments',
  'packages',
  'durationMinutes',
  'pricingType',
  'price',
  'availability',
  'validFrom',
  'validUntil',
  'terms',
  'couponId',
  'heading',
  'subheading',
  'desktopImage',
  'mobileImage',
  'contentBlocks',
  'patronName',
  'rating',
]);

const treatmentSchema = new mongoose.Schema(
  {
    name: { type: String, trim: true, maxlength: 120 },
    description: { type: String, trim: true, maxlength: 2000, default: '' },
    durationMinutes: { type: Number, min: 0, default: null },
    price: { type: Number, min: 0, default: null },
  },
  { _id: false }
);

const contentBlockSchema = new mongoose.Schema(
  {
    heading: { type: String, trim: true, maxlength: 180, default: '' },
    body: { type: String, trim: true, maxlength: 5000, default: '' },
    image: { type: String, trim: true, default: '' },
  },
  { _id: false }
);

const websiteContentSchema = new mongoose.Schema(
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
    type: {
      type: String,
      enum: WEBSITE_CONTENT_TYPES,
      required: true,
      index: true,
    },
    title: { type: String, required: true, trim: true, maxlength: 180 },
    subtitle: { type: String, trim: true, maxlength: 180, default: '' },
    category: { type: String, trim: true, maxlength: 100, default: '' },
    pageKey: { type: String, lowercase: true, trim: true, maxlength: 80, default: '' },
    shortDescription: { type: String, trim: true, maxlength: 500, default: '' },
    description: { type: String, trim: true, maxlength: 10000, default: '' },
    coverImage: { type: String, trim: true, default: '' },
    galleryImages: { type: [String], default: [] },
    ctaLabel: { type: String, trim: true, maxlength: 80, default: '' },
    ctaDestination: { type: String, trim: true, maxlength: 500, default: '' },
    displayOrder: { type: Number, min: 0, default: 0, index: true },
    isPublished: { type: Boolean, default: false, index: true },
    publishedAt: { type: Date, default: null },
    status: {
      type: String,
      enum: Object.values(ENTITY_STATUS),
      default: ENTITY_STATUS.ACTIVE,
      required: true,
      index: true,
    },
    cuisineType: { type: String, trim: true, maxlength: 120, default: '' },
    openingHours: { type: String, trim: true, maxlength: 500, default: '' },
    location: { type: String, trim: true, maxlength: 300, default: '' },
    contact: { type: String, trim: true, maxlength: 200, default: '' },
    facilities: { type: [String], default: [] },
    menuInformation: { type: String, trim: true, maxlength: 2000, default: '' },
    menuFileUrl: { type: String, trim: true, maxlength: 1000, default: '' },
    treatments: { type: [treatmentSchema], default: [] },
    packages: { type: [treatmentSchema], default: [] },
    durationMinutes: { type: Number, min: 0, default: null },
    pricingType: {
      type: String,
      enum: ['FIXED', 'ENQUIRY'],
      default: 'ENQUIRY',
    },
    price: { type: Number, min: 0, default: null },
    availability: { type: String, trim: true, maxlength: 500, default: '' },
    validFrom: { type: Date, default: null },
    validUntil: { type: Date, default: null },
    terms: { type: String, trim: true, maxlength: 5000, default: '' },
    couponId: { type: mongoose.Schema.Types.ObjectId, ref: 'Coupon', default: null },
    heading: { type: String, trim: true, maxlength: 180, default: '' },
    subheading: { type: String, trim: true, maxlength: 300, default: '' },
    desktopImage: { type: String, trim: true, default: '' },
    mobileImage: { type: String, trim: true, default: '' },
    contentBlocks: { type: [contentBlockSchema], default: [] },
    patronName: { type: String, trim: true, maxlength: 120, default: '' },
    rating: { type: Number, min: 1, max: 5, default: 5 },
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

websiteContentSchema.index({
  tenantId: 1,
  propertyId: 1,
  type: 1,
  status: 1,
  isPublished: 1,
  displayOrder: 1,
});
websiteContentSchema.index({ propertyId: 1, type: 1, isPublished: 1, displayOrder: 1 });
websiteContentSchema.index({ tenantId: 1, propertyId: 1, pageKey: 1 });

export const WebsiteContent = mongoose.model('WebsiteContent', websiteContentSchema);
