import { ApiError } from '../../utils/apiError.js';
import { sendSuccess } from '../../utils/apiResponse.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { ACCOUNT_TYPES } from '../../utils/constants.js';
import * as subscriptionService from './subscription.service.js';

export const getSubscriptions = asyncHandler(async (req, res) => {
  const result = await subscriptionService.listSubscriptions({
    callerUser: req.user,
    resolvedTenant: req.tenant,
    query: req.query,
  });
  return sendSuccess(res, { statusCode: 200, message: 'Subscriptions fetched successfully', data: result });
});

export const getSubscription = asyncHandler(async (req, res) => {
  const result = await subscriptionService.getSubscriptionById({
    subscriptionId: req.params.id,
    callerUser: req.user,
    resolvedTenant: req.tenant,
  });
  return sendSuccess(res, { statusCode: 200, message: 'Subscription fetched successfully', data: result });
});

export const createSubscription = asyncHandler(async (req, res) => {
  const targetTenantId =
    req.user.accountType === ACCOUNT_TYPES.SUPER_ADMIN
      ? req.body.tenantId || req.tenant?._id
      : req.tenant?._id;

  if (!targetTenantId) {
    throw new ApiError(400, 'tenantId is required.');
  }

  const result = await subscriptionService.createOrSwitchSubscription({
    targetTenantId: targetTenantId.toString(),
    planId: req.body.planId,
    billingCycle: req.body.billingCycle,
    startDate: req.body.startDate,
    endDate: req.body.endDate,
    status: req.body.status,
    notes: req.body.notes,
  });

  return sendSuccess(res, { statusCode: 201, message: 'Subscription created successfully', data: result });
});

export const updateSubscription = asyncHandler(async (req, res) => {
  const result = await subscriptionService.updateSubscription({
    subscriptionId: req.params.id,
    payload: req.body,
    callerUser: req.user,
    resolvedTenant: req.tenant,
  });
  return sendSuccess(res, { statusCode: 200, message: 'Subscription updated successfully', data: result });
});
