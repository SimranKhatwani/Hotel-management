import { sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import * as menuService from '../services/menu.service.js';

export const getCategories = asyncHandler(async (req, res) => {
  const result = await menuService.listMenuCategories({
    tenantId: req.tenant._id,
    callerUser: req.user,
    callerRole: req.role,
    membership: req.membership,
    query: req.query,
  });
  return sendSuccess(res, { statusCode: 200, message: 'Menu categories fetched successfully', data: result });
});

export const createCategory = asyncHandler(async (req, res) => {
  const result = await menuService.createMenuCategory({
    tenantId: req.tenant._id,
    propertyId: req.branch._id,
    payload: req.body,
  });
  return sendSuccess(res, { statusCode: 201, message: 'Menu category created successfully', data: result });
});

export const updateCategory = asyncHandler(async (req, res) => {
  const result = await menuService.updateMenuCategory({
    categoryId: req.params.id,
    tenantId: req.tenant._id,
    payload: req.body,
    callerUser: req.user,
    callerRole: req.role,
    membership: req.membership,
  });
  return sendSuccess(res, { statusCode: 200, message: 'Menu category updated successfully', data: result });
});

export const archiveCategory = asyncHandler(async (req, res) => {
  const result = await menuService.archiveMenuCategory({
    categoryId: req.params.id,
    tenantId: req.tenant._id,
    callerUser: req.user,
    callerRole: req.role,
    membership: req.membership,
  });
  return sendSuccess(res, { statusCode: 200, message: 'Menu category archived successfully', data: result });
});

export const getItems = asyncHandler(async (req, res) => {
  const result = await menuService.listMenuItems({
    tenantId: req.tenant._id,
    callerUser: req.user,
    callerRole: req.role,
    membership: req.membership,
    query: req.query,
  });
  return sendSuccess(res, { statusCode: 200, message: 'Menu items fetched successfully', data: result });
});

export const createItem = asyncHandler(async (req, res) => {
  const result = await menuService.createMenuItem({
    tenantId: req.tenant._id,
    propertyId: req.branch._id,
    payload: req.body,
  });
  return sendSuccess(res, { statusCode: 201, message: 'Menu item created successfully', data: result });
});

export const updateItem = asyncHandler(async (req, res) => {
  const result = await menuService.updateMenuItem({
    itemId: req.params.id,
    tenantId: req.tenant._id,
    payload: req.body,
    callerUser: req.user,
    callerRole: req.role,
    membership: req.membership,
  });
  return sendSuccess(res, { statusCode: 200, message: 'Menu item updated successfully', data: result });
});

export const archiveItem = asyncHandler(async (req, res) => {
  const result = await menuService.archiveMenuItem({
    itemId: req.params.id,
    tenantId: req.tenant._id,
    callerUser: req.user,
    callerRole: req.role,
    membership: req.membership,
  });
  return sendSuccess(res, { statusCode: 200, message: 'Menu item archived successfully', data: result });
});

export const restoreItem = asyncHandler(async (req, res) => {
  const result = await menuService.archiveMenuItem({
    itemId: req.params.id,
    tenantId: req.tenant._id,
    callerUser: req.user,
    callerRole: req.role,
    membership: req.membership,
    restore: true,
  });
  return sendSuccess(res, { statusCode: 200, message: 'Menu item restored successfully', data: result });
});
