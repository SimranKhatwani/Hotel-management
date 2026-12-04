import { Subscription, SubscriptionPlan } from '../../models/index.js';
import { ApiError } from '../../utils/apiError.js';
import { ENTITY_STATUS, SUBSCRIPTION_STATUS } from '../../utils/constants.js';
import { isValidObjectId, parsePagination } from '../../utils/rbacHelpers.js';

export async function listPlans(query) {
  const { page, limit, skip } = parsePagination(query);
  const filter = {};

  if (query.status) {
    filter.status = query.status.toUpperCase();
  }
  if (query.billingCycle) {
    filter.billingCycle = query.billingCycle.toUpperCase();
  }

  const [plans, total] = await Promise.all([
    SubscriptionPlan.find(filter).sort({ price: 1, createdAt: 1 }).skip(skip).limit(limit).lean(),
    SubscriptionPlan.countDocuments(filter),
  ]);

  return {
    plans,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
}

export async function getPlanById(planId) {
  if (!isValidObjectId(planId)) {
    throw new ApiError(400, 'Invalid plan ID format.');
  }

  const plan = await SubscriptionPlan.findById(planId).lean();
  if (!plan) {
    throw new ApiError(404, 'Subscription plan not found.');
  }

  return { plan };
}

export async function createPlan(payload) {
  const existing = await SubscriptionPlan.findOne({ planName: payload.planName.trim() });
  if (existing) {
    throw new ApiError(409, `Subscription plan '${payload.planName.trim()}' already exists.`);
  }

  const plan = await SubscriptionPlan.create({
    planName: payload.planName.trim(),
    description: payload.description?.trim() || '',
    price: payload.price,
    billingCycle: payload.billingCycle.toUpperCase(),
    branchLimit: payload.branchLimit,
    roomLimit: payload.roomLimit,
    staffLimit: payload.staffLimit,
    features: payload.features || {},
    status: payload.status ? payload.status.toUpperCase() : ENTITY_STATUS.ACTIVE,
  });

  return { plan: plan.toJSON() };
}

export async function updatePlan(planId, payload) {
  if (!isValidObjectId(planId)) {
    throw new ApiError(400, 'Invalid plan ID format.');
  }

  const plan = await SubscriptionPlan.findById(planId);
  if (!plan) {
    throw new ApiError(404, 'Subscription plan not found.');
  }

  const updatableFields = [
    'planName',
    'description',
    'price',
    'billingCycle',
    'branchLimit',
    'roomLimit',
    'staffLimit',
    'status',
  ];

  for (const field of updatableFields) {
    if (payload[field] !== undefined) {
      if (field === 'planName' || field === 'description') {
        plan[field] = payload[field].trim();
      } else if (field === 'billingCycle' || field === 'status') {
        plan[field] = payload[field].toUpperCase();
      } else {
        plan[field] = payload[field];
      }
    }
  }

  if (payload.features && typeof payload.features === 'object') {
    plan.features = {
      ...plan.features.toObject(),
      ...payload.features,
    };
  }

  await plan.save();
  return { plan: plan.toJSON() };
}

export async function deletePlan(planId) {
  if (!isValidObjectId(planId)) {
    throw new ApiError(400, 'Invalid plan ID format.');
  }

  const plan = await SubscriptionPlan.findById(planId);
  if (!plan) {
    throw new ApiError(404, 'Subscription plan not found.');
  }

  const activeSubs = await Subscription.countDocuments({
    planId: plan._id,
    status: { $in: [SUBSCRIPTION_STATUS.ACTIVE, SUBSCRIPTION_STATUS.TRIAL] },
  });

  if (activeSubs > 0) {
    throw new ApiError(409, 'Cannot delete plan while tenants have active or trial subscriptions on it.');
  }

  plan.status = ENTITY_STATUS.INACTIVE;
  await plan.save();
}
