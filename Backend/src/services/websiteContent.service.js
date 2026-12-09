import fs from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { Readable } from 'node:stream';
import mongoose from 'mongoose';
import { Coupon, Property, Tenant, WebsiteContent } from '../models/index.js';
import { WEBSITE_CONTENT_FIELDS } from '../models/websiteContent.model.js';
import { ApiError } from '../utils/apiError.js';
import { ENTITY_STATUS } from '../utils/constants.js';
import { isValidObjectId, parsePagination } from '../utils/rbacHelpers.js';
import { recordAuditLog } from './audit.service.js';
import { WEBSITE_UPLOAD_DIR } from '../config/websiteUpload.js';

const CONTENT_ASSET_PATH = '/public/website-assets/';
const WEBSITE_GRIDFS_BUCKET = 'websiteAssets';

export function getWebsiteAssetsBucket() {
  if (!mongoose.connection?.db) {
    throw new ApiError(503, 'Database connection is not ready for image storage.');
  }
  return new mongoose.mongo.GridFSBucket(mongoose.connection.db, {
    bucketName: WEBSITE_GRIDFS_BUCKET,
  });
}

async function uploadBufferToGridFS({ filename, buffer, mimeType, metadata = {} }) {
  const bucket = getWebsiteAssetsBucket();
  await new Promise((resolve, reject) => {
    const uploadStream = bucket.openUploadStream(filename, {
      metadata: {
        contentType: mimeType,
        ...metadata,
      },
    });
    uploadStream.on('error', reject);
    uploadStream.on('finish', resolve);
    Readable.from(buffer).pipe(uploadStream);
  });
}

function pickContentFields(payload) {
  return Object.fromEntries(
    WEBSITE_CONTENT_FIELDS
      .filter((field) => payload[field] !== undefined)
      .map((field) => [field, payload[field]])
  );
}

function validateContentPayload(payload) {
  for (const [field, label] of [
    ['ctaDestination', 'CTA destination'],
    ['menuFileUrl', 'Menu file URL'],
  ]) {
    const value = payload[field];
    if (!value) continue;

    if (value.startsWith('/') && !value.startsWith('//')) continue;
    try {
      if (new URL(value).protocol === 'https:') continue;
    } catch {
      // Report all malformed and unsupported destinations consistently below.
    }
    throw new ApiError(400, `${label} must be a site-relative path or an HTTPS URL.`);
  }

  if (
    payload.validFrom &&
    payload.validUntil &&
    new Date(payload.validUntil) < new Date(payload.validFrom)
  ) {
    throw new ApiError(400, 'validUntil must be on or after validFrom.');
  }
}

async function validateCouponAssociation(couponId, tenantId) {
  if (!couponId) return;
  if (!isValidObjectId(couponId)) {
    throw new ApiError(400, 'Invalid couponId format.');
  }

  const coupon = await Coupon.findOne({
    _id: couponId,
    tenantId,
    status: ENTITY_STATUS.ACTIVE,
  }).select('_id').lean();
  if (!coupon) {
    throw new ApiError(400, 'The selected coupon is not active for this tenant.');
  }
}

async function writeAudit({ tenantId, propertyId, userId, ipAddress, action, content }) {
  await recordAuditLog({
    tenantId,
    propertyId,
    userId,
    ipAddress,
    action,
    entityType: 'WEBSITE_CONTENT',
    entityId: content?._id || null,
    metadata: {
      type: content?.type || null,
      title: content?.title || null,
    },
  });
}

export async function listTenantWebsiteContent({ tenantId, propertyId, query }) {
  const { page, limit, skip } = parsePagination(query);
  const filter = { tenantId, propertyId };

  if (query.type) {
    const types = String(query.type).split(',').map((entry) => entry.trim().toUpperCase()).filter(Boolean);
    filter.type = types.length === 1 ? types[0] : { $in: types };
  }
  if (query.status && query.status.toUpperCase() !== 'ALL') {
    filter.status = query.status.toUpperCase();
  } else if (!query.status) {
    filter.status = ENTITY_STATUS.ACTIVE;
  }
  if (query.search) {
    const safeSearch = query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    filter.$or = [
      { title: new RegExp(safeSearch, 'i') },
      { subtitle: new RegExp(safeSearch, 'i') },
      { category: new RegExp(safeSearch, 'i') },
    ];
  }

  const [items, total] = await Promise.all([
    WebsiteContent.find(filter)
      .select('-tenantId')
      .sort({ displayOrder: 1, updatedAt: -1, _id: 1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    WebsiteContent.countDocuments(filter),
  ]);

  return {
    items,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
  };
}

export async function getTenantWebsiteContent({ id, tenantId, propertyId }) {
  if (!isValidObjectId(id)) throw new ApiError(400, 'Invalid website content ID format.');
  const item = await WebsiteContent.findOne({ _id: id, tenantId, propertyId })
    .select('-tenantId')
    .lean();
  if (!item) throw new ApiError(404, 'Website content not found.');
  return { item };
}

export async function createTenantWebsiteContent({
  tenantId,
  propertyId,
  payload,
  userId,
  ipAddress,
}) {
  const fields = pickContentFields(payload);
  validateContentPayload(fields);
  await validateCouponAssociation(fields.couponId, tenantId);

  if (fields.type === 'PAGE' && !fields.pageKey) {
    throw new ApiError(400, 'A page key is required for content pages.');
  }
  if (fields.type === 'PAGE') {
    const existingPage = await WebsiteContent.exists({
      tenantId,
      propertyId,
      type: 'PAGE',
      pageKey: fields.pageKey.toLowerCase(),
      status: ENTITY_STATUS.ACTIVE,
    });
    if (existingPage) throw new ApiError(409, 'A content page already uses this page key.');
  }

  const item = await WebsiteContent.create({
    ...fields,
    tenantId,
    propertyId,
    status: ENTITY_STATUS.ACTIVE,
    publishedAt: fields.isPublished ? new Date() : null,
  });
  await writeAudit({
    tenantId,
    propertyId,
    userId,
    ipAddress,
    action: fields.isPublished ? 'CREATE_AND_PUBLISH' : 'CREATE',
    content: item,
  });
  return { item: item.toJSON() };
}

export async function updateTenantWebsiteContent({
  id,
  tenantId,
  propertyId,
  payload,
  userId,
  ipAddress,
}) {
  if (!isValidObjectId(id)) throw new ApiError(400, 'Invalid website content ID format.');
  const item = await WebsiteContent.findOne({ _id: id, tenantId, propertyId });
  if (!item || item.status !== ENTITY_STATUS.ACTIVE) {
    throw new ApiError(404, 'Website content not found.');
  }

  const fields = pickContentFields(payload);
  validateContentPayload(fields);
  await validateCouponAssociation(fields.couponId, tenantId);

  const nextType = fields.type || item.type;
  const nextPageKey = fields.pageKey === undefined ? item.pageKey : fields.pageKey;
  if (nextType === 'PAGE' && !nextPageKey) {
    throw new ApiError(400, 'A page key is required for content pages.');
  }
  if (nextType === 'PAGE') {
    const duplicatePage = await WebsiteContent.exists({
      _id: { $ne: item._id },
      tenantId,
      propertyId,
      type: 'PAGE',
      pageKey: nextPageKey.toLowerCase(),
      status: ENTITY_STATUS.ACTIVE,
    });
    if (duplicatePage) throw new ApiError(409, 'A content page already uses this page key.');
  }

  const wasPublished = item.isPublished;
  for (const [field, value] of Object.entries(fields)) item[field] = value;
  if (item.isPublished && !wasPublished) item.publishedAt = new Date();
  if (!item.isPublished) item.publishedAt = null;
  await item.save();

  await writeAudit({
    tenantId,
    propertyId,
    userId,
    ipAddress,
    action: wasPublished === item.isPublished
      ? 'UPDATE'
      : item.isPublished
        ? 'PUBLISH'
        : 'UNPUBLISH',
    content: item,
  });
  return { item: item.toJSON() };
}

export async function archiveTenantWebsiteContent({ id, tenantId, propertyId, userId, ipAddress }) {
  if (!isValidObjectId(id)) throw new ApiError(400, 'Invalid website content ID format.');
  const item = await WebsiteContent.findOne({ _id: id, tenantId, propertyId });
  if (!item || item.status !== ENTITY_STATUS.ACTIVE) {
    throw new ApiError(404, 'Website content not found.');
  }

  item.status = ENTITY_STATUS.INACTIVE;
  item.isPublished = false;
  item.publishedAt = null;
  await item.save();
  await writeAudit({
    tenantId,
    propertyId,
    userId,
    ipAddress,
    action: 'ARCHIVE',
    content: item,
  });
  return { item: item.toJSON() };
}

export async function listPublicWebsiteContent({ propertyId, type }) {
  if (!isValidObjectId(propertyId)) throw new ApiError(400, 'Invalid propertyId format.');

  const property = await Property.findOne({
    _id: propertyId,
    status: ENTITY_STATUS.ACTIVE,
    isPublished: true,
  }).select('_id tenantId').lean();
  if (!property) throw new ApiError(404, 'Published hotel branch not found.');

  const tenant = await Tenant.findOne({
    _id: property.tenantId,
    status: ENTITY_STATUS.ACTIVE,
  }).select('_id').lean();
  if (!tenant) throw new ApiError(404, 'Hotel is currently unavailable.');

  const filter = {
    tenantId: tenant._id,
    propertyId: property._id,
    status: ENTITY_STATUS.ACTIVE,
    isPublished: true,
  };
  if (type) filter.type = type.toUpperCase();

  const now = new Date();
  filter.$and = [
    { $or: [{ type: { $ne: 'OFFER' } }, { validFrom: null }, { validFrom: { $lte: now } }] },
    { $or: [{ type: { $ne: 'OFFER' } }, { validUntil: null }, { validUntil: { $gte: now } }] },
  ];

  const items = await WebsiteContent.find(filter)
    .select('-tenantId')
    .sort({ displayOrder: 1, createdAt: 1, _id: 1 })
    .lean();
  return { items };
}

const imageTypeSignatures = [
  { extension: 'jpg', mimeType: 'image/jpeg', matches: (buffer) => buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff },
  { extension: 'png', mimeType: 'image/png', matches: (buffer) => buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) },
  { extension: 'webp', mimeType: 'image/webp', matches: (buffer) => buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP' },
];

export async function storeWebsiteAssets(files, context = {}) {
  if (!files?.length) throw new ApiError(400, 'Select at least one image to upload.');

  const saved = [];

  for (const file of files) {
    const signature = imageTypeSignatures.find(
      (type) => type.mimeType === file.mimetype && type.matches(file.buffer)
    );
    if (!signature) {
      throw new ApiError(400, 'Only valid JPEG, PNG, and WebP image files can be uploaded.');
    }

    const filename = `${randomUUID()}.${signature.extension}`;
    await uploadBufferToGridFS({
      filename,
      buffer: file.buffer,
      mimeType: signature.mimeType,
      metadata: {
        originalName: file.originalname || filename,
        size: file.size,
        tenantId: context.tenantId ? String(context.tenantId) : null,
        propertyId: context.propertyId ? String(context.propertyId) : null,
      },
    });
    saved.push({
      filename,
      url: `${CONTENT_ASSET_PATH}${filename}`,
      mimeType: signature.mimeType,
      size: file.size,
      storage: 'gridfs',
    });
  }

  return saved;
}

export async function auditWebsiteAssetUpload({ tenantId, propertyId, userId, ipAddress, assets }) {
  await recordAuditLog({
    tenantId,
    propertyId,
    userId,
    ipAddress,
    action: 'UPLOAD',
    entityType: 'WEBSITE_CONTENT_ASSET',
    metadata: {
      count: assets.length,
      filenames: assets.map((asset) => asset.filename),
    },
  });
}

function validateAssetFilename(filename) {
  if (!/^[a-f0-9-]{36}\.(jpg|png|webp)$/.test(filename)) {
    throw new ApiError(404, 'Website image not found.');
  }
  return filename;
}

async function getReferencedAsset(filename, contentFilter, requirePublishedProperty = false) {
  validateAssetFilename(filename);
  const publicUrl = `${CONTENT_ASSET_PATH}${filename}`;
  const content = await WebsiteContent.findOne({
    ...contentFilter,
    $or: [
      { coverImage: publicUrl },
      { galleryImages: publicUrl },
      { desktopImage: publicUrl },
      { mobileImage: publicUrl },
      { contentBlocks: { $elemMatch: { image: publicUrl } } },
    ],
  }).select('propertyId tenantId').lean();
  if (!content) throw new ApiError(404, 'Website image not found.');

  if (requirePublishedProperty) {
    const property = await Property.findOne({
      _id: content.propertyId,
      tenantId: content.tenantId,
      status: ENTITY_STATUS.ACTIVE,
      isPublished: true,
    }).select('_id tenantId').lean();
    const tenant = property && await Tenant.findOne({
      _id: property.tenantId,
      status: ENTITY_STATUS.ACTIVE,
    }).select('_id').lean();
    if (!tenant) throw new ApiError(404, 'Website image not found.');
  }

  const bucket = getWebsiteAssetsBucket();
  const [gridFile] = await bucket.find({ filename }).sort({ uploadDate: -1 }).limit(1).toArray();
  if (gridFile) {
    const ext = filename.split('.').pop();
    const fallbackMime = ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg';
    return {
      source: 'gridfs',
      contentType: gridFile.metadata?.contentType || fallbackMime,
      stream: bucket.openDownloadStream(gridFile._id),
    };
  }

  const filepath = path.join(WEBSITE_UPLOAD_DIR, filename);
  try {
    await fs.access(filepath);
  } catch {
    throw new ApiError(404, 'Website image not found.');
  }
  return { source: 'disk', filepath };
}

export async function getPublicWebsiteAsset(filename) {
  const now = new Date();
  return getReferencedAsset(filename, {
    status: ENTITY_STATUS.ACTIVE,
    isPublished: true,
    $and: [
      { $or: [{ type: { $ne: 'OFFER' } }, { validFrom: null }, { validFrom: { $lte: now } }] },
      { $or: [{ type: { $ne: 'OFFER' } }, { validUntil: null }, { validUntil: { $gte: now } }] },
    ],
  }, true);
}

export async function getTenantWebsiteAsset({ filename, tenantId, propertyId }) {
  return getReferencedAsset(filename, {
    tenantId,
    propertyId,
    status: ENTITY_STATUS.ACTIVE,
  });
}
