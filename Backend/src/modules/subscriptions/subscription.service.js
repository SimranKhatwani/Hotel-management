import { Subscription, SubscriptionPlan, Tenant } from '../../models/index.js';
import { ApiError } from '../../utils/apiError.js';
import {
  ACCOUNT_TYPES,
  BILLING_CYCLES,
  ENTITY_STATUS,
  SUBSCRIPTION_STATUS,
} from '../../utils/constants.js';
import { isValidObjectId, parsePagination } from '../../utils/rbacHelpers.js';
import { sessionOpts, withTransaction } from '../../utils/transactionHelper.js';

function computeEndDate(startDate, billingCycle) {
  const end = new Date(startDate);
  if (billingCycle === BILLING_CYCLES.YEARLY) {
    end.setFullYear(end.getFullYear() + 1);
  } else if (billingCycle === BILLING_CYCLES.QUARTERLY) {
    end.setMonth(end.getMonth() + 3);
  } else {
    end.setMonth(end.getMonth() + 1);
  }
  return end;
}

export async function listSubscriptions({ callerUser, resolvedTenant, query }) {
  const { page, limit, skip } = parsePagination(query);
  const filter = {};

  if (callerUser.accountType === ACCOUNT_TYPES.SUPER_ADMIN) {
    if (query.tenantId) {
      if (!isValidObjectId(query.tenantId)) {
        throw new ApiError(400, 'Invalid tenantId filter.');
      }
      filter.tenantId = query.tenantId;
    }
  } else {
    if (!resolvedTenant) {
      throw new ApiError(403, 'Tenant context is required.');
    }
    filter.tenantId = resolvedTenant._id;
  }

  if (query.status) {
    filter.status = query.status.toUpperCase();
  }

  const [subscriptions, total] = await Promise.all([
    Subscription.find(filter)
      .populate({ path: 'planId', select: 'planName price billingCycle branchLimit roomLimit staffLimit features' })
      .populate({ path: 'tenantId', select: 'name code status' })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Subscription.countDocuments(filter),
  ]);

  return {
    subscriptions,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
}

export async function getSubscriptionById({ subscriptionId, callerUser, resolvedTenant }) {
  if (!isValidObjectId(subscriptionId)) {
    throw new ApiError(400, 'Invalid subscription ID format.');
  }

  const subscription = await Subscription.findById(subscriptionId)
    .populate('planId')
    .populate({ path: 'tenantId', select: 'name code status' })
    .lean();

  if (!subscription) {
    throw new ApiError(404, 'Subscription not found.');
  }

  if (
    callerUser.accountType !== ACCOUNT_TYPES.SUPER_ADMIN &&
    (!resolvedTenant || subscription.tenantId._id.toString() !== resolvedTenant._id.toString())
  ) {
    throw new ApiError(403, 'Access denied: subscription belongs to another tenant.');
  }

  return { subscription };
}

/**
 * Assigns a subscription plan to a tenant while preserving historical subscription records.
 */
export async function createOrSwitchSubscription({
  targetTenantId,
  planId,
  billingCycle,
  startDate,
  endDate,
  status = SUBSCRIPTION_STATUS.ACTIVE,
  notes = '',
}) {
  if (!isValidObjectId(targetTenantId) || !isValidObjectId(planId)) {
    throw new ApiError(400, 'Invalid tenantId or planId format.');
  }

  const [tenant, plan] = await Promise.all([
    Tenant.findById(targetTenantId),
    SubscriptionPlan.findById(planId),
  ]);

  if (!tenant) throw new ApiError(404, 'Tenant not found.');
  if (!plan || plan.status !== ENTITY_STATUS.ACTIVE) {
    throw new ApiError(404, 'Active subscription plan not found.');
  }

  const effectiveCycle = (billingCycle || plan.billingCycle).toUpperCase();
  const effectiveStart = startDate ? new Date(startDate) : new Date();
  const effectiveEnd = endDate ? new Date(endDate) : computeEndDate(effectiveStart, effectiveCycle);

  if (effectiveEnd <= effectiveStart) {
    throw new ApiError(400, 'endDate must be after startDate.');
  }

  const created = await withTransaction(async (session) => {
    const existingActive = await Subscription.findOne({
      tenantId: tenant._id,
      status: { $in: [SUBSCRIPTION_STATUS.ACTIVE, SUBSCRIPTION_STATUS.TRIAL] },
    })
      .sort({ createdAt: -1 })
      .session(session);

    let previousSubscriptionId = null;
    if (existingActive) {
      existingActive.status = SUBSCRIPTION_STATUS.SUPERSEDED;
      await existingActive.save(sessionOpts(session));
      previousSubscriptionId = existingActive._id;
    }

    const [subscription] = await Subscription.create(
      [
        {
          tenantId: tenant._id,
          planId: plan._id,
          startDate: effectiveStart,
          endDate: effectiveEnd,
          billingCycle: effectiveCycle,
          status: status.toUpperCase(),
          amount: plan.price,
          nextBillingDate: effectiveEnd,
          previousSubscriptionId,
          notes,
        },
      ],
      sessionOpts(session)
    );

    return subscription;
  });

  return getSubscriptionById({
    subscriptionId: created._id.toString(),
    callerUser: { accountType: ACCOUNT_TYPES.SUPER_ADMIN },
    resolvedTenant: null,
  });
}

export async function updateSubscription({ subscriptionId, payload, callerUser, resolvedTenant }) {
  if (!isValidObjectId(subscriptionId)) {
    throw new ApiError(400, 'Invalid subscription ID format.');
  }

  const existing = await Subscription.findById(subscriptionId);
  if (!existing) {
    throw new ApiError(404, 'Subscription not found.');
  }

  if (
    callerUser.accountType !== ACCOUNT_TYPES.SUPER_ADMIN &&
    (!resolvedTenant || existing.tenantId.toString() !== resolvedTenant._id.toString())
  ) {
    throw new ApiError(403, 'Access denied: subscription belongs to another tenant.');
  }

  // Upgrading or downgrading plan creates a new historical record and marks previous SUPERSEDED
  if (payload.planId && payload.planId.toString() !== existing.planId.toString()) {
    return createOrSwitchSubscription({
      targetTenantId: existing.tenantId.toString(),
      planId: payload.planId,
      billingCycle: payload.billingCycle,
      notes: payload.notes || 'Plan upgrade/downgrade',
    });
  }

  if (callerUser.accountType !== ACCOUNT_TYPES.SUPER_ADMIN && payload.status) {
    if (payload.status.toUpperCase() !== SUBSCRIPTION_STATUS.CANCELLED) {
      throw new ApiError(403, 'Only Super Admin can change subscription status beyond cancellation.');
    }
  }

  if (payload.status) existing.status = payload.status.toUpperCase();
  if (payload.endDate) existing.endDate = new Date(payload.endDate);
  if (payload.nextBillingDate) existing.nextBillingDate = new Date(payload.nextBillingDate);
  if (payload.notes !== undefined) existing.notes = payload.notes;

  await existing.save();

  return getSubscriptionById({
    subscriptionId: existing._id.toString(),
    callerUser,
    resolvedTenant,
  });
}
