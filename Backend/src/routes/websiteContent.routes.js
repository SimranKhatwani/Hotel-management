import { Router } from 'express';
import multer from 'multer';
import { body, param, query } from 'express-validator';
import { authenticateUser } from '../middleware/authenticate.js';
import { authorizePermission } from '../middleware/authorize.js';
import { requireFeature } from '../middleware/requireFeature.js';
import { resolveBranch, validateBranchAccess } from '../middleware/resolveBranch.js';
import { resolveTenant, validateTenantOwnership } from '../middleware/resolveTenant.js';
import { validateRequest, rejectUnknownFields } from '../middleware/validateRequest.js';
import { WEBSITE_CONTENT_FIELDS, WEBSITE_CONTENT_TYPES } from '../models/websiteContent.model.js';
import { ApiError } from '../utils/apiError.js';
import { ACCOUNT_TYPES } from '../utils/constants.js';
import * as websiteContentController from '../controllers/websiteContent.controller.js';

const router = Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 10, fields: 2, parts: 12 },
  fileFilter(_req, file, callback) {
    const allowedTypes = new Set(['image/jpeg', 'image/png', 'image/webp']);
    if (!allowedTypes.has(file.mimetype)) {
      return callback(new ApiError(400, 'Only JPEG, PNG, and WebP image files are supported.'));
    }
    return callback(null, true);
  },
});

const parseImageUploads = (req, res, next) => {
  upload.array('images', 10)(req, res, (error) => {
    if (!error) return next();
    if (error instanceof multer.MulterError) {
      const message = error.code === 'LIMIT_FILE_SIZE'
        ? 'Each image must be 5 MB or smaller.'
        : error.code === 'LIMIT_FILE_COUNT'
          ? 'Upload no more than 10 images at a time.'
          : error.message;
      return next(new ApiError(400, message));
    }
    return next(error);
  });
};

const requireTenantUser = (req, _res, next) => {
  if (req.user?.accountType !== ACCOUNT_TYPES.TENANT_USER) {
    return next(new ApiError(403, 'Website content is available only to tenant users.'));
  }
  return next();
};

const createValidation = [
  body('type').isIn(WEBSITE_CONTENT_TYPES).withMessage('Unsupported website content type.'),
  body('title').trim().notEmpty().isLength({ max: 180 }),
];

const updateValidation = [
  body('type').optional().isIn(WEBSITE_CONTENT_TYPES),
  body('title').optional().trim().notEmpty().isLength({ max: 180 }),
];

const textFieldLimits = {
  subtitle: 180,
  category: 100,
  shortDescription: 500,
  description: 10000,
  ctaLabel: 80,
  ctaDestination: 500,
  cuisineType: 120,
  openingHours: 500,
  location: 300,
  contact: 200,
  menuInformation: 2000,
  menuFileUrl: 1000,
  availability: 500,
  terms: 5000,
  heading: 180,
  subheading: 300,
  patronName: 120,
};

for (const [field, maxLength] of Object.entries(textFieldLimits)) {
  createValidation.push(body(field).optional({ nullable: true }).isString().isLength({ max: maxLength }));
  updateValidation.push(body(field).optional({ nullable: true }).isString().isLength({ max: maxLength }));
}

for (const field of ['coverImage', 'desktopImage', 'mobileImage']) {
  createValidation.push(body(field).optional({ nullable: true }).isString());
  updateValidation.push(body(field).optional({ nullable: true }).isString());
}

for (const field of ['galleryImages', 'facilities']) {
  createValidation.push(body(field).optional().isArray({ max: field === 'galleryImages' ? 20 : 50 }));
  updateValidation.push(body(field).optional().isArray({ max: field === 'galleryImages' ? 20 : 50 }));
  createValidation.push(body(`${field}.*`).isString().notEmpty());
  updateValidation.push(body(`${field}.*`).isString().notEmpty());
}

createValidation.push(
  body('displayOrder').optional().isInt({ min: 0, max: 100000 }),
  body('isPublished').optional().isBoolean(),
  body('treatments').optional().isArray({ max: 50 }),
  body('packages').optional().isArray({ max: 50 }),
  body('contentBlocks').optional().isArray({ max: 30 }),
  body('durationMinutes').optional({ nullable: true }).isInt({ min: 0 }),
  body('price').optional({ nullable: true }).isFloat({ min: 0 }),
  body('pricingType').optional().isIn(['FIXED', 'ENQUIRY']),
  body('validFrom').optional({ nullable: true }).isISO8601(),
  body('validUntil').optional({ nullable: true }).isISO8601(),
  body('couponId').optional({ nullable: true, checkFalsy: true }).isMongoId(),
  body('pageKey').optional({ checkFalsy: true }).trim().matches(/^[a-z0-9-]{1,80}$/),
  body('rating').optional({ nullable: true }).isInt({ min: 1, max: 5 }),
  rejectUnknownFields(WEBSITE_CONTENT_FIELDS),
  validateRequest
);

updateValidation.push(
  body('displayOrder').optional().isInt({ min: 0, max: 100000 }),
  body('isPublished').optional().isBoolean(),
  body('treatments').optional().isArray({ max: 50 }),
  body('packages').optional().isArray({ max: 50 }),
  body('contentBlocks').optional().isArray({ max: 30 }),
  body('durationMinutes').optional({ nullable: true }).isInt({ min: 0 }),
  body('price').optional({ nullable: true }).isFloat({ min: 0 }),
  body('pricingType').optional().isIn(['FIXED', 'ENQUIRY']),
  body('validFrom').optional({ nullable: true }).isISO8601(),
  body('validUntil').optional({ nullable: true }).isISO8601(),
  body('couponId').optional({ nullable: true, checkFalsy: true }).isMongoId(),
  body('pageKey').optional({ checkFalsy: true }).trim().matches(/^[a-z0-9-]{1,80}$/),
  body('rating').optional({ nullable: true }).isInt({ min: 1, max: 5 }),
  rejectUnknownFields(WEBSITE_CONTENT_FIELDS),
  validateRequest
);

router.use(
  authenticateUser,
  requireTenantUser,
  resolveTenant,
  validateTenantOwnership,
  resolveBranch,
  validateBranchAccess,
  requireFeature('websiteCms')
);

router.get(
  '/',
  authorizePermission('website.view'),
  query('page').optional().isInt({ min: 1 }),
  query('limit').optional().isInt({ min: 1, max: 100 }),
  query('type').optional().custom((value) => {
    const types = String(value).split(',').map((entry) => entry.trim().toUpperCase()).filter(Boolean);
    if (!types.length || types.some((entry) => !WEBSITE_CONTENT_TYPES.includes(entry))) {
      throw new Error('Unsupported website content type.');
    }
    return true;
  }),
  query('status').optional().isIn(['ACTIVE', 'INACTIVE', 'ALL']),
  query('search').optional().isString().trim().isLength({ max: 100 }),
  validateRequest,
  websiteContentController.getWebsiteContent
);
router.post(
  '/uploads',
  authorizePermission('website.manage'),
  parseImageUploads,
  websiteContentController.uploadWebsiteAssets
);
router.post(
  '/',
  authorizePermission('website.manage'),
  createValidation,
  websiteContentController.createWebsiteContent
);
router.get(
  '/assets/:filename',
  authorizePermission('website.view'),
  websiteContentController.getWebsiteAssetPreview
);
router.get(
  '/:id',
  authorizePermission('website.view'),
  param('id').isMongoId(),
  validateRequest,
  websiteContentController.getWebsiteContentItem
);
router.put(
  '/:id',
  authorizePermission('website.manage'),
  param('id').isMongoId(),
  updateValidation,
  websiteContentController.updateWebsiteContent
);
router.delete(
  '/:id',
  authorizePermission('website.manage'),
  param('id').isMongoId(),
  validateRequest,
  websiteContentController.archiveWebsiteContent
);

export default router;
