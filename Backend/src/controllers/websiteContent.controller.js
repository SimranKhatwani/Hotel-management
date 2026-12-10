import { sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import * as websiteContentService from '../services/websiteContent.service.js';

function getAuditContext(req) {
  return {
    userId: req.user._id,
    ipAddress: req.ip,
  };
}

export const getWebsiteContent = asyncHandler(async (req, res) => {
  const result = await websiteContentService.listTenantWebsiteContent({
    tenantId: req.tenant._id,
    propertyId: req.branch._id,
    query: req.query,
  });
  return sendSuccess(res, { message: 'Website content fetched successfully', data: result });
});

export const getWebsiteContentItem = asyncHandler(async (req, res) => {
  const result = await websiteContentService.getTenantWebsiteContent({
    id: req.params.id,
    tenantId: req.tenant._id,
    propertyId: req.branch._id,
  });
  return sendSuccess(res, { message: 'Website content fetched successfully', data: result });
});

export const createWebsiteContent = asyncHandler(async (req, res) => {
  const result = await websiteContentService.createTenantWebsiteContent({
    tenantId: req.tenant._id,
    propertyId: req.branch._id,
    payload: req.body,
    ...getAuditContext(req),
  });
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Website content created successfully',
    data: result,
  });
});

export const updateWebsiteContent = asyncHandler(async (req, res) => {
  const result = await websiteContentService.updateTenantWebsiteContent({
    id: req.params.id,
    tenantId: req.tenant._id,
    propertyId: req.branch._id,
    payload: req.body,
    ...getAuditContext(req),
  });
  return sendSuccess(res, { message: 'Website content updated successfully', data: result });
});

export const archiveWebsiteContent = asyncHandler(async (req, res) => {
  const result = await websiteContentService.archiveTenantWebsiteContent({
    id: req.params.id,
    tenantId: req.tenant._id,
    propertyId: req.branch._id,
    ...getAuditContext(req),
  });
  return sendSuccess(res, { message: 'Website content archived successfully', data: result });
});

function streamWebsiteAsset(res, next, asset, cacheControl) {
  res.setHeader('Cache-Control', cacheControl);
  if (asset.source === 'buffer') {
    res.setHeader('Content-Type', asset.contentType);
    return res.send(asset.buffer);
  }
  if (asset.source === 'gridfs') {
    res.setHeader('Content-Type', asset.contentType);
    asset.stream.on('error', next);
    return asset.stream.pipe(res);
  }
  return res.sendFile(asset.filepath);
}

export const uploadWebsiteAssets = asyncHandler(async (req, res) => {
  const assets = await websiteContentService.storeWebsiteAssets(req.files, {
    tenantId: req.tenant._id,
    propertyId: req.branch._id,
  });
  await websiteContentService.auditWebsiteAssetUpload({
    tenantId: req.tenant._id,
    propertyId: req.branch._id,
    ...getAuditContext(req),
    assets,
  });
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Website images uploaded successfully',
    data: { assets },
  });
});

export const getPublicWebsiteContent = asyncHandler(async (req, res) => {
  const result = await websiteContentService.listPublicWebsiteContent({
    propertyId: req.params.propertyId,
    type: req.query.type,
  });
  return sendSuccess(res, { message: 'Published website content fetched successfully', data: result });
});

export const getPublicWebsiteAsset = asyncHandler(async (req, res, next) => {
  const asset = await websiteContentService.getPublicWebsiteAsset(req.params.filename);
  return streamWebsiteAsset(res, next, asset, 'public, max-age=86400');
});

export const getWebsiteAssetPreview = asyncHandler(async (req, res, next) => {
  const asset = await websiteContentService.getTenantWebsiteAsset({
    filename: req.params.filename,
    tenantId: req.tenant._id,
    propertyId: req.branch._id,
  });
  return streamWebsiteAsset(res, next, asset, 'private, max-age=300');
});
