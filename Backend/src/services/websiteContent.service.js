import fs from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { Readable } from 'node:stream';
import mongoose from 'mongoose';
import { Coupon, MenuItem, Property, RoomCategory, Tenant, WebsiteContent } from '../models/index.js';
import { WEBSITE_CONTENT_FIELDS } from '../models/websiteContent.model.js';
import { ApiError } from '../utils/apiError.js';
import { ENTITY_STATUS } from '../utils/constants.js';
import { isValidObjectId, parsePagination } from '../utils/rbacHelpers.js';
import { recordAuditLog } from './audit.service.js';
import { emitToProperty } from '../realtime/socket.js';
import { WEBSITE_UPLOAD_DIR } from '../config/websiteUpload.js';

const CONTENT_ASSET_PATH = '/public/website-assets/';
const WEBSITE_GRIDFS_BUCKET = 'websiteAssets';
const ASSET_CACHE_MAX = 64;
const ASSET_CACHE_TTL_MS = 10 * 60 * 1000;
const AUTH_CACHE_TTL_MS = 60 * 1000;
const CONTENT_CACHE_TTL_MS = 60 * 1000;
const assetBufferCache = new Map();
const assetAccessCache = new Map();
const publicContentCache = new Map();
const inFlightAssetDownloads = new Map();

function invalidateWebsiteCache(propertyId = null) {
  assetAccessCache.clear();
  if (!propertyId) {
    publicContentCache.clear();
    return;
  }
  const propKey = `${String(propertyId)}:`;
  for (const key of publicContentCache.keys()) {
    if (key.startsWith(propKey)) publicContentCache.delete(key);
  }
}

async function persistAssetToDiskCache(filename, buffer) {
  try {
    await fs.mkdir(WEBSITE_UPLOAD_DIR, { recursive: true });
    await fs.writeFile(path.join(WEBSITE_UPLOAD_DIR, filename), buffer);
  } catch {
    // Disk cache is best-effort; GridFS remains authoritative.
  }
}

function getMimeFromFilename(filename) {
  const ext = String(filename || '').split('.').pop()?.toLowerCase();
  return ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg';
}

function streamToBuffer(stream, timeoutMs = 20000) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    const timer = setTimeout(() => {
      try {
        stream.destroy();
      } catch {
        // ignore
      }
      reject(new Error('GridFS image download timed out.'));
    }, timeoutMs);
    stream.on('data', (chunk) => chunks.push(chunk));
    stream.on('error', (err) => {
      clearTimeout(timer);
      reject(err);
    });
    stream.on('end', () => {
      clearTimeout(timer);
      resolve(Buffer.concat(chunks));
    });
  });
}

function getCachedAssetBuffer(filename) {
  const entry = assetBufferCache.get(filename);
  if (!entry) return null;
  if (Date.now() - entry.cachedAt > ASSET_CACHE_TTL_MS) {
    assetBufferCache.delete(filename);
    return null;
  }
  assetBufferCache.delete(filename);
  assetBufferCache.set(filename, entry);
  return entry;
}

function setCachedAssetBuffer(filename, value) {
  if (assetBufferCache.has(filename)) assetBufferCache.delete(filename);
  while (assetBufferCache.size >= ASSET_CACHE_MAX) {
    const oldestKey = assetBufferCache.keys().next().value;
    assetBufferCache.delete(oldestKey);
  }
  assetBufferCache.set(filename, { ...value, cachedAt: Date.now() });
}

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
  invalidateWebsiteCache(propertyId);
  emitToProperty(
    { tenantId, propertyId },
    'website-content:updated',
    { itemId: item._id, action: item.isPublished ? 'PUBLISH' : 'CREATE', type: item.type }
  );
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
  invalidateWebsiteCache(propertyId);
  emitToProperty(
    { tenantId, propertyId },
    'website-content:updated',
    { itemId: item._id, action: 'UPDATE', type: item.type, isPublished: item.isPublished }
  );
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
  invalidateWebsiteCache(propertyId);
  emitToProperty(
    { tenantId, propertyId },
    'website-content:updated',
    { itemId: item._id, action: 'ARCHIVE', type: item.type }
  );
  return { item: item.toJSON() };
}

export async function listPublicWebsiteContent({ propertyId, type }) {
  if (!isValidObjectId(propertyId)) throw new ApiError(400, 'Invalid propertyId format.');

  const normalizedType = type ? type.toUpperCase() : 'ALL';
  const cacheKey = `${String(propertyId)}:${normalizedType}`;
  const cached = publicContentCache.get(cacheKey);
  if (cached && Date.now() - cached.cachedAt < CONTENT_CACHE_TTL_MS) {
    return cached.data;
  }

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
  if (type) filter.type = normalizedType;

  const now = new Date();
  filter.$and = [
    { $or: [{ type: { $ne: 'OFFER' } }, { validFrom: null }, { validFrom: { $lte: now } }] },
    { $or: [{ type: { $ne: 'OFFER' } }, { validUntil: null }, { validUntil: { $gte: now } }] },
  ];

  const items = await WebsiteContent.find(filter)
    .select('-tenantId')
    .sort({ displayOrder: 1, createdAt: 1, _id: 1 })
    .lean();
  const data = { items };
  publicContentCache.set(cacheKey, { data, cachedAt: Date.now() });
  return data;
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
    setCachedAssetBuffer(filename, {
      contentType: signature.mimeType,
      buffer: file.buffer,
      tenantId: context.tenantId ? String(context.tenantId) : null,
      propertyId: context.propertyId ? String(context.propertyId) : null,
    });
    await persistAssetToDiskCache(filename, file.buffer);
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

async function verifyAssetAccess(filename, contentFilter, requirePublishedProperty) {
  const cacheKey = `${filename}:${requirePublishedProperty ? 'pub' : String(contentFilter.tenantId || '')}`;
  const cachedAccess = assetAccessCache.get(cacheKey);
  if (cachedAccess && Date.now() - cachedAccess.checkedAt < AUTH_CACHE_TTL_MS) {
    return cachedAccess.ownerRef;
  }

  const publicUrl = `${CONTENT_ASSET_PATH}${filename}`;
  let ownerRef = await WebsiteContent.findOne({
    ...contentFilter,
    $or: [
      { coverImage: publicUrl },
      { galleryImages: publicUrl },
      { desktopImage: publicUrl },
      { mobileImage: publicUrl },
      { contentBlocks: { $elemMatch: { image: publicUrl } } },
    ],
  }).select('propertyId tenantId').lean();

  if (!ownerRef) {
    const menuFilter = {
      status: ENTITY_STATUS.ACTIVE,
      isArchived: false,
      ...(requirePublishedProperty ? { isPublished: true, isAvailable: true } : {}),
      ...(contentFilter.tenantId ? { tenantId: contentFilter.tenantId } : {}),
      ...(contentFilter.propertyId ? { propertyId: contentFilter.propertyId } : {}),
    };
    ownerRef = await MenuItem.findOne({
      ...menuFilter,
      imageUrl: publicUrl,
    }).select('propertyId tenantId').lean();
  }

  if (!ownerRef) {
    const scopeFilter = {
      status: ENTITY_STATUS.ACTIVE,
      ...(contentFilter.tenantId ? { tenantId: contentFilter.tenantId } : {}),
      ...(contentFilter.propertyId ? { propertyId: contentFilter.propertyId } : {}),
    };
    ownerRef = await RoomCategory.findOne({
      ...scopeFilter,
      images: publicUrl,
    }).select('propertyId tenantId').lean();
  }

  if (!ownerRef) {
    const propFilter = {
      status: ENTITY_STATUS.ACTIVE,
      ...(requirePublishedProperty ? { isPublished: true } : {}),
      ...(contentFilter.tenantId ? { tenantId: contentFilter.tenantId } : {}),
      ...(contentFilter.propertyId ? { _id: contentFilter.propertyId } : {}),
      images: publicUrl,
    };
    const propDoc = await Property.findOne(propFilter).select('_id tenantId').lean();
    if (propDoc) {
      ownerRef = { propertyId: propDoc._id, tenantId: propDoc.tenantId };
    }
  }

  if (ownerRef && requirePublishedProperty) {
    const [property, tenant] = await Promise.all([
      Property.findOne({
        _id: ownerRef.propertyId,
        tenantId: ownerRef.tenantId,
        status: ENTITY_STATUS.ACTIVE,
        isPublished: true,
      }).select('_id tenantId').lean(),
      Tenant.findOne({
        _id: ownerRef.tenantId,
        status: ENTITY_STATUS.ACTIVE,
      }).select('_id').lean(),
    ]);
    if (!property || !tenant) throw new ApiError(404, 'Website image not found.');
  }

  if (ownerRef) {
    assetAccessCache.set(cacheKey, { ownerRef, checkedAt: Date.now() });
  }
  return ownerRef;
}

async function loadAssetBufferFromGridFs(filename) {
  if (inFlightAssetDownloads.has(filename)) {
    return inFlightAssetDownloads.get(filename);
  }
  const task = (async () => {
    const bucket = getWebsiteAssetsBucket();
    const [gridFile] = await bucket.find({ filename }).sort({ uploadDate: -1 }).limit(1).toArray();
    if (!gridFile) return null;
    const contentType = gridFile.metadata?.contentType || getMimeFromFilename(filename);
    const buffer = await streamToBuffer(bucket.openDownloadStream(gridFile._id));
    const entry = {
      contentType,
      buffer,
      tenantId: gridFile.metadata?.tenantId || null,
      propertyId: gridFile.metadata?.propertyId || null,
    };
    setCachedAssetBuffer(filename, entry);
    persistAssetToDiskCache(filename, buffer);
    return entry;
  })().finally(() => {
    inFlightAssetDownloads.delete(filename);
  });
  inFlightAssetDownloads.set(filename, task);
  return task;
}

async function getReferencedAsset(filename, contentFilter, requirePublishedProperty = false) {
  validateAssetFilename(filename);
  const ownerRef = await verifyAssetAccess(filename, contentFilter, requirePublishedProperty);
  const cached = getCachedAssetBuffer(filename);

  if (cached) {
    const canPreviewByMetadata =
      !requirePublishedProperty &&
      cached.tenantId &&
      contentFilter.tenantId &&
      String(cached.tenantId) === String(contentFilter.tenantId);
    if (!ownerRef && !canPreviewByMetadata) {
      throw new ApiError(404, 'Website image not found.');
    }
    return {
      source: 'buffer',
      contentType: cached.contentType,
      buffer: cached.buffer,
    };
  }

  // Fast local SSD cache before hitting MongoDB GridFS
  if (ownerRef) {
    const filepath = path.join(WEBSITE_UPLOAD_DIR, filename);
    try {
      const diskBuffer = await fs.readFile(filepath);
      const contentType = getMimeFromFilename(filename);
      setCachedAssetBuffer(filename, {
        contentType,
        buffer: diskBuffer,
        tenantId: ownerRef.tenantId ? String(ownerRef.tenantId) : null,
        propertyId: ownerRef.propertyId ? String(ownerRef.propertyId) : null,
      });
      return {
        source: 'buffer',
        contentType,
        buffer: diskBuffer,
      };
    } catch {
      // Cache miss on disk; fall through to GridFS.
    }
  }

  const loaded = await loadAssetBufferFromGridFs(filename);
  if (!loaded) {
    throw new ApiError(404, 'Website image not found.');
  }

  const canPreviewByMetadata =
    !requirePublishedProperty &&
    loaded.tenantId &&
    contentFilter.tenantId &&
    String(loaded.tenantId) === String(contentFilter.tenantId);
  if (!ownerRef && !canPreviewByMetadata) {
    throw new ApiError(404, 'Website image not found.');
  }

  return {
    source: 'buffer',
    contentType: loaded.contentType,
    buffer: loaded.buffer,
  };
}

export async function warmPublicWebsiteAssetsCache() {
  try {
    const bucket = getWebsiteAssetsBucket();
    const files = await bucket.find({}).project({ filename: 1 }).limit(32).toArray();
    for (const file of files) {
      if (!file?.filename) continue;
      const diskPath = path.join(WEBSITE_UPLOAD_DIR, file.filename);
      try {
        await fs.access(diskPath);
      } catch {
        await loadAssetBufferFromGridFs(file.filename).catch(() => {});
      }
    }
  } catch {
    // Non-fatal background cache warmup.
  }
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
