import mongoose from 'mongoose';
import {
  Property,
  Role,
  Subscription,
  Tenant,
  TenantMembership,
} from '../../models/index.js';
import { ApiError } from '../../utils/apiError.js';
import {
  ENTITY_STATUS,
  MEMBERSHIP_STATUS,
  SUBSCRIPTION_STATUS,
  SYSTEM_ROLE_CODES,
} from '../../utils/constants.js';
import { sessionOpts } from '../../utils/transactionHelper.js';

/**
 * Retrieves the currently valid active or trial subscription for a tenant, populated with plan.
 */
export async function getActiveTenantSubscription(tenantId, session = null) {
  const now = new Date();
  const subscription = await Subscription.findOne({
    tenantId,
    status: { $in: [SUBSCRIPTION_STATUS.ACTIVE, SUBSCRIPTION_STATUS.TRIAL] },
    endDate: { $gt: now },
  })
    .sort({ createdAt: -1 })
    .populate('planId')
    .session(session);

  if (!subscription || !subscription.planId) {
    throw new ApiError(
      403,
      'No active subscription found for this tenant. Please activate or renew a subscription plan.'
    );
  }

  return subscription;
}

/**
 * Acquires a tenant-level write-lock inside a transaction (via quotaVersion bump)
 * and enforces branchLimit, roomLimit, or staffLimit atomically on the backend.
 */
export async function assertQuotaAvailable({ tenantId, resourceType, increment = 1, session = null }) {
  // Serialize concurrent quota-consuming operations on the same tenant when inside a transaction
  await Tenant.findByIdAndUpdate(
    tenantId,
    { $inc: { quotaVersion: 1 } },
    sessionOpts(session)
  );

  const subscription = await getActiveTenantSubscription(tenantId, session);
  const plan = subscription.planId;

  if (resourceType === 'branch') {
    const currentBranches = await Property.countDocuments({
      tenantId,
      status: ENTITY_STATUS.ACTIVE,
    }).session(session);

    if (currentBranches + increment > plan.branchLimit) {
      throw new ApiError(
        403,
        `Subscription branch limit reached (${currentBranches}/${plan.branchLimit} on '${plan.planName}' plan). Upgrade your plan to add more branches.`
      );
    }
    return { subscription, plan, currentCount: currentBranches, limit: plan.branchLimit };
  }

  if (resourceType === 'room') {
    const RoomModel = mongoose.models.Room;
    const currentRooms = RoomModel
      ? await RoomModel.countDocuments({ tenantId, isDeleted: { $ne: true } }).session(session)
      : 0;

    if (currentRooms + increment > plan.roomLimit) {
      throw new ApiError(
        403,
        `Subscription room limit reached (${currentRooms}/${plan.roomLimit} on '${plan.planName}' plan). Upgrade your plan to add more rooms.`
      );
    }
    return { subscription, plan, currentCount: currentRooms, limit: plan.roomLimit };
  }

  if (resourceType === 'staff') {
    const ownerRole = await Role.findOne({
      code: SYSTEM_ROLE_CODES.TENANT_OWNER,
      tenantId: null,
    })
      .session(session)
      .lean();

    const staffFilter = {
      tenantId,
      membershipStatus: MEMBERSHIP_STATUS.ACTIVE,
    };
    if (ownerRole) {
      staffFilter.roleId = { $ne: ownerRole._id };
    }

    const currentStaff = await TenantMembership.countDocuments(staffFilter).session(session);

    if (currentStaff + increment > plan.staffLimit) {
      throw new ApiError(
        403,
        `Subscription staff limit reached (${currentStaff}/${plan.staffLimit} on '${plan.planName}' plan). Upgrade your plan to add more staff.`
      );
    }
    return { subscription, plan, currentCount: currentStaff, limit: plan.staffLimit };
  }

  throw new ApiError(500, `Unsupported quota resource type: ${resourceType}`);
}

/**
 * Verifies that the tenant's active subscription enables the specified feature flag.
 */
export async function assertFeatureEnabled(tenantId, featureKey) {
  const subscription = await getActiveTenantSubscription(tenantId);
  const features = subscription.planId.features || {};

  if (!features[featureKey]) {
    throw new ApiError(
      403,
      `Feature '${featureKey}' is not included in your current '${subscription.planId.planName}' subscription plan.`
    );
  }

  return subscription;
}
