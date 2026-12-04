import { SubscriptionPlan, Tenant, TenantMembership, User } from '../../models/index.js';
import { ApiError } from '../../utils/apiError.js';
import {
  ACCOUNT_TYPES,
  ENTITY_STATUS,
  MEMBERSHIP_STATUS,
  SUBSCRIPTION_STATUS,
  SYSTEM_ROLE_CODES,
  USER_STATUS,
} from '../../utils/constants.js';
import { getSystemRoleByCode, parsePagination } from '../../utils/rbacHelpers.js';
import { recordAuditLog } from '../auditLogs/audit.service.js';
import { createOrSwitchSubscription } from '../subscriptions/subscription.service.js';

export async function onboardTenant({ name, code, owner, planId = null }) {
  const normalizedCode = code.trim().toUpperCase();
  const existingTenant = await Tenant.findOne({ code: normalizedCode });
  if (existingTenant) {
    throw new ApiError(409, `Tenant with code '${normalizedCode}' already exists.`);
  }

  const ownerRole = await getSystemRoleByCode(SYSTEM_ROLE_CODES.TENANT_OWNER);
  if (!ownerRole) {
    throw new ApiError(500, 'TENANT_OWNER system role is not seeded.');
  }

  const normalizedEmail = owner.email.trim().toLowerCase();
  let ownerUser = await User.findOne({ email: normalizedEmail });

  if (ownerUser) {
    if (ownerUser.accountType !== ACCOUNT_TYPES.TENANT_USER) {
      throw new ApiError(409, 'Owner email belongs to a non-TENANT_USER account.');
    }
  } else {
    ownerUser = await User.create({
      name: owner.name.trim(),
      email: normalizedEmail,
      password: owner.password,
      phone: owner.phone || null,
      accountType: ACCOUNT_TYPES.TENANT_USER,
      status: USER_STATUS.ACTIVE,
    });
  }

  const tenant = await Tenant.create({
    name: name.trim(),
    code: normalizedCode,
    ownerUserId: ownerUser._id,
    status: ENTITY_STATUS.ACTIVE,
  });

  const membership = await TenantMembership.create({
    userId: ownerUser._id,
    tenantId: tenant._id,
    roleId: ownerRole._id,
    membershipStatus: MEMBERSHIP_STATUS.ACTIVE,
  });

  await recordAuditLog({
    tenantId: tenant._id,
    userId: ownerUser._id,
    action: 'TENANT_CREATED',
    entityType: 'Tenant',
    entityId: tenant._id,
    metadata: { name: tenant.name, code: tenant.code },
  });

  let subscription = null;
  let targetPlanId = planId;
  if (!targetPlanId) {
    const defaultPlan = await SubscriptionPlan.findOne({ status: ENTITY_STATUS.ACTIVE })
      .sort({ price: 1, createdAt: 1 })
      .lean();
    if (defaultPlan) {
      targetPlanId = defaultPlan._id.toString();
    }
  }

  if (targetPlanId) {
    const subResult = await createOrSwitchSubscription({
      targetTenantId: tenant._id.toString(),
      planId: targetPlanId,
      status: planId ? SUBSCRIPTION_STATUS.ACTIVE : SUBSCRIPTION_STATUS.TRIAL,
      notes: 'Initial subscription assigned during tenant onboarding',
    });
    subscription = subResult.subscription;
  }

  return {
    tenant: tenant.toJSON(),
    owner: ownerUser.toJSON(),
    membership: membership.toJSON(),
    subscription,
  };
}

export async function listTenants({ callerUser, resolvedTenant, query }) {
  if (callerUser.accountType !== ACCOUNT_TYPES.SUPER_ADMIN) {
    return {
      tenants: resolvedTenant ? [resolvedTenant] : [],
      pagination: { page: 1, limit: 1, total: resolvedTenant ? 1 : 0, totalPages: 1 },
    };
  }

  const { page, limit, skip } = parsePagination(query);
  const [tenants, total] = await Promise.all([
    Tenant.find({}).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    Tenant.countDocuments({}),
  ]);

  return {
    tenants,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
}

export async function updateTenant(tenant, { name, status }) {
  if (name !== undefined) tenant.name = name.trim();
  if (status !== undefined) tenant.status = status.toUpperCase();
  await tenant.save();
  return tenant.toJSON();
}
