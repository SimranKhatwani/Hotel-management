import mongoose from 'mongoose';
import { ENTITY_STATUS } from '../utils/constants.js';
import { MENU_SECTIONS } from './menuCategory.model.js';

export const MENU_FOOD_TYPES = Object.freeze([
  'VEGETARIAN',
  'NON_VEGETARIAN',
  'VEGAN',
  'EGG',
]);

export const MENU_SPICE_LEVELS = Object.freeze(['NONE', 'MILD', 'MEDIUM', 'HOT', 'VERY_HOT']);

const servingOptionSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    price: { type: Number, required: true, min: 0 },
    isDefault: { type: Boolean, default: false },
    isAvailable: { type: Boolean, default: true },
    displayOrder: { type: Number, min: 0, default: 0 },
  },
  { _id: true }
);

const customizationOptionSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    description: { type: String, trim: true, maxlength: 500, default: '' },
    additionalPrice: { type: Number, min: 0, default: 0 },
    isAvailable: { type: Boolean, default: true },
    displayOrder: { type: Number, min: 0, default: 0 },
  },
  { _id: true }
);

const customizationGroupSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    description: { type: String, trim: true, maxlength: 500, default: '' },
    isRequired: { type: Boolean, default: false },
    minSelections: { type: Number, min: 0, default: 0 },
    maxSelections: { type: Number, min: 1, default: 1 },
    options: { type: [customizationOptionSchema], default: [] },
    displayOrder: { type: Number, min: 0, default: 0 },
  },
  { _id: true }
);

const menuItemSchema = new mongoose.Schema(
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
    section: {
      type: String,
      enum: MENU_SECTIONS,
      required: true,
      index: true,
    },
    categoryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'MenuCategory',
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: [true, 'Dish name is required'],
      trim: true,
      maxlength: [160, 'Dish name must not exceed 160 characters'],
    },
    shortDescription: { type: String, trim: true, maxlength: 500, default: '' },
    description: { type: String, trim: true, maxlength: 5000, default: '' },
    cuisineType: { type: String, trim: true, maxlength: 120, default: '' },
    foodType: { type: String, enum: MENU_FOOD_TYPES, default: 'VEGETARIAN' },
    imageUrl: { type: String, trim: true, maxlength: 1000, default: '' },
    ingredients: { type: [String], default: [] },
    allergens: { type: [String], default: [] },
    preparationTimeMinutes: { type: Number, min: 0, max: 1440, default: null },
    spicyLevel: { type: String, enum: MENU_SPICE_LEVELS, default: 'NONE' },
    isChefSpecial: { type: Boolean, default: false },
    isRecommended: { type: Boolean, default: false },
    isNewItem: { type: Boolean, default: false },
    allowSpecialInstructions: { type: Boolean, default: true },
    servingOptions: {
      type: [servingOptionSchema],
      default: [],
      validate: {
        validator(options) {
          return options.length > 0 && options.filter((option) => option.isDefault).length === 1;
        },
        message: 'A menu item must have serving sizes and exactly one default serving size.',
      },
    },
    customizationGroups: { type: [customizationGroupSchema], default: [] },
    isAvailable: { type: Boolean, default: true, index: true },
    roomServiceAvailable: { type: Boolean, default: false, index: true },
    mealPeriod: {
      type: String,
      enum: ['ALL_DAY', 'BREAKFAST', 'LUNCH', 'HIGH_TEA', 'DINNER', 'LATE_NIGHT'],
      default: 'ALL_DAY',
    },
    availableFrom: { type: String, trim: true, maxlength: 10, default: '' },
    availableTo: { type: String, trim: true, maxlength: 10, default: '' },
    isPublished: { type: Boolean, default: false, index: true },
    displayOrder: { type: Number, min: 0, default: 0 },
    status: {
      type: String,
      enum: Object.values(ENTITY_STATUS),
      default: ENTITY_STATUS.ACTIVE,
      required: true,
      index: true,
    },
    isArchived: { type: Boolean, default: false, index: true },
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

menuItemSchema.index({ tenantId: 1, propertyId: 1, section: 1, categoryId: 1, displayOrder: 1 });
menuItemSchema.index({ propertyId: 1, section: 1, isPublished: 1, isAvailable: 1, status: 1 });
menuItemSchema.index({ propertyId: 1, name: 1, section: 1, isArchived: 1 });

export const MenuItem = mongoose.model('MenuItem', menuItemSchema);
