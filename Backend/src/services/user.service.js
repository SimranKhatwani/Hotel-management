import { Booking, Guest, TenantMembership, User } from '../models/index.js';
import { ApiError } from '../utils/apiError.js';
import { ACCOUNT_TYPES, USER_STATUS } from '../utils/constants.js';
import { isValidObjectId, parsePagination } from '../utils/rbacHelpers.js';

function escapeRegex(value = '') {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export async function listUsers(query = {}) {
  const { page, limit, skip } = parsePagination(query, { defaultLimit: 50, maxLimit: 200 });
  const filter = {};

  if (query.accountType) {
    filter.accountType = String(query.accountType).toUpperCase();
  }
  if (query.status) {
    filter.status = String(query.status).toUpperCase();
  }
  if (query.search && String(query.search).trim()) {
    const rx = new RegExp(escapeRegex(String(query.search).trim()), 'i');
    filter.$or = [{ name: rx }, { email: rx }, { phone: rx }];
  }

  const [users, total] = await Promise.all([
    User.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    User.countDocuments(filter),
  ]);

  const userIds = users.map((u) => u._id);
  const [memberships, guestLinks, bookingLinks] = userIds.length
    ? await Promise.all([
        TenantMembership.find({ userId: { $in: userIds } })
          .populate({ path: 'tenantId', select: 'name code status' })
          .populate({ path: 'roleId', select: 'name code' })
          .lean(),
        Guest.find({ userId: { $in: userIds } })
          .populate({ path: 'tenantId', select: 'name code status' })
          .lean(),
        Booking.find({ customerUserId: { $in: userIds } })
          .select('customerUserId tenantId')
          .populate({ path: 'tenantId', select: 'name code status' })
          .lean(),
      ])
    : [[], [], []];

  const membershipsByUser = new Map();
  for (const m of memberships) {
    const uid = String(m.userId);
    if (!membershipsByUser.has(uid)) membershipsByUser.set(uid, []);
    if (m.tenantId) {
      membershipsByUser.get(uid).push({
        _id: m.tenantId._id,
        name: m.tenantId.name,
        code: m.tenantId.code,
        status: m.tenantId.status,
        roleName: m.roleId?.name || m.roleId?.code || 'Staff',
        roleCode: m.roleId?.code || '',
        membershipStatus: m.membershipStatus,
      });
    }
  }

  const customerTenantsByUser = new Map();
  const addCustomerTenant = (userId, tenantObj) => {
    if (!userId || !tenantObj?._id) return;
    const uid = String(userId);
    if (!customerTenantsByUser.has(uid)) customerTenantsByUser.set(uid, new Map());
    customerTenantsByUser.get(uid).set(String(tenantObj._id), {
      _id: tenantObj._id,
      name: tenantObj.name,
      code: tenantObj.code,
      status: tenantObj.status,
      roleName: 'Customer',
      roleCode: 'CUSTOMER',
    });
  };

  for (const g of guestLinks) addCustomerTenant(g.userId, g.tenantId);
  for (const b of bookingLinks) addCustomerTenant(b.customerUserId, b.tenantId);

  const enrichedUsers = users.map((uDoc) => {
    const u = uDoc.toJSON();
    const uid = String(u._id);
    if (u.accountType === ACCOUNT_TYPES.SUPER_ADMIN) {
      return {
        ...u,
        tenantName: 'Platform Control Plane',
        tenants: [],
        roleLabel: 'Super Admin',
      };
    }

    if (u.accountType === ACCOUNT_TYPES.TENANT_USER) {
      const mTenants = membershipsByUser.get(uid) || [];
      return {
        ...u,
        tenants: mTenants,
        tenantName: mTenants.map((t) => t.name).filter(Boolean).join(', ') || 'Unassigned',
        roleLabel: mTenants.map((t) => t.roleName).filter(Boolean).join(', ') || 'Tenant User',
      };
    }

    const cTenants = Array.from((customerTenantsByUser.get(uid) || new Map()).values());
    return {
      ...u,
      tenants: cTenants,
      tenantName: cTenants.map((t) => t.name).filter(Boolean).join(', ') || 'Registered Guest',
      roleLabel: 'Customer',
    };
  });

  return {
    users: enrichedUsers,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
}

export async function updateOwnProfile(user, { name, phone }) {
  if (name !== undefined) user.name = name.trim();
  if (phone !== undefined) user.phone = phone;
  await user.save();
  return user.toJSON();
}

export async function updateUserStatus(userId, status, callerUser) {
  if (!isValidObjectId(userId)) {
    throw new ApiError(400, 'Invalid user ID format.');
  }

  if (userId.toString() === callerUser._id.toString()) {
    throw new ApiError(400, 'You cannot change your own account status.');
  }

  const normalizedStatus = status.toUpperCase();
  if (!Object.values(USER_STATUS).includes(normalizedStatus)) {
    throw new ApiError(400, `Status must be one of: ${Object.values(USER_STATUS).join(', ')}`);
  }

  const user = await User.findById(userId);
  if (!user) {
    throw new ApiError(404, 'User not found.');
  }

  user.status = normalizedStatus;
  await user.save();
  return user.toJSON();
}
