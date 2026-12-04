import { sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import * as rateService from '../services/rate.service.js';

export const createRate = asyncHandler(async (req, res) => {
  const result = await rateService.createRateRule({
    tenantId: req.tenant._id,
    propertyId: req.branch._id,
    payload: req.body,
  });
  return sendSuccess(res, { statusCode: 201, message: 'Rate rule created successfully', data: result });
});

export const getRates = asyncHandler(async (req, res) => {
  const result = await rateService.listRateRules({
    tenantId: req.tenant._id,
    callerUser: req.user,
    callerRole: req.role,
    membership: req.membership,
    query: req.query,
  });
  return sendSuccess(res, { statusCode: 200, message: 'Rate rules fetched successfully', data: result });
});

export const getRate = asyncHandler(async (req, res) => {
  const result = await rateService.getRateRuleById({
    rateId: req.params.id,
    tenantId: req.tenant._id,
    callerUser: req.user,
    callerRole: req.role,
    membership: req.membership,
  });
  return sendSuccess(res, { statusCode: 200, message: 'Rate rule fetched successfully', data: result });
});

export const updateRate = asyncHandler(async (req, res) => {
  const result = await rateService.updateRateRule({
    rateId: req.params.id,
    tenantId: req.tenant._id,
    payload: req.body,
    callerUser: req.user,
    callerRole: req.role,
    membership: req.membership,
  });
  return sendSuccess(res, { statusCode: 200, message: 'Rate rule updated successfully', data: result });
});

export const deleteRate = asyncHandler(async (req, res) => {
  await rateService.deleteRateRule({
    rateId: req.params.id,
    tenantId: req.tenant._id,
    callerUser: req.user,
    callerRole: req.role,
    membership: req.membership,
  });
  return sendSuccess(res, { statusCode: 200, message: 'Rate rule deleted successfully', data: {} });
});
