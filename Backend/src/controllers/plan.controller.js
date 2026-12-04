import { sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import * as planService from '../services/plan.service.js';

export const getPlans = asyncHandler(async (req, res) => {
  const result = await planService.listPlans(req.query);
  return sendSuccess(res, { statusCode: 200, message: 'Subscription plans fetched successfully', data: result });
});

export const getPlan = asyncHandler(async (req, res) => {
  const result = await planService.getPlanById(req.params.id);
  return sendSuccess(res, { statusCode: 200, message: 'Subscription plan fetched successfully', data: result });
});

export const createPlan = asyncHandler(async (req, res) => {
  const result = await planService.createPlan(req.body);
  return sendSuccess(res, { statusCode: 201, message: 'Subscription plan created successfully', data: result });
});

export const updatePlan = asyncHandler(async (req, res) => {
  const result = await planService.updatePlan(req.params.id, req.body);
  return sendSuccess(res, { statusCode: 200, message: 'Subscription plan updated successfully', data: result });
});

export const deletePlan = asyncHandler(async (req, res) => {
  await planService.deletePlan(req.params.id);
  return sendSuccess(res, { statusCode: 200, message: 'Subscription plan deactivated successfully', data: {} });
});
