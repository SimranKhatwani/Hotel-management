import { assertFeatureEnabled } from '../modules/subscriptions/subscriptionQuota.service.js';
import { ApiError } from '../utils/apiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ACCOUNT_TYPES } from '../utils/constants.js';

/**
 * Middleware that ensures the resolved tenant's active subscription plan enables `featureKey`.
 */
export function requireFeature(featureKey) {
  return asyncHandler(async (req, _res, next) => {
    if (req.user?.accountType === ACCOUNT_TYPES.SUPER_ADMIN) {
      return next();
    }

    if (!req.tenant) {
      throw new ApiError(403, 'Tenant context is required to verify subscription features.');
    }

    req.subscription = await assertFeatureEnabled(req.tenant._id, featureKey);
    return next();
  });
}
