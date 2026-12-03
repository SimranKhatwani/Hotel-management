import {
  BranchAssignment,
  RefreshToken,
  TenantMembership,
  User,
} from '../../models/index.js';
import { ApiError } from '../../utils/apiError.js';
import {
  ACCOUNT_TYPES,
  ENTITY_STATUS,
  MEMBERSHIP_STATUS,
  SYSTEM_ROLE_CODES,
  USER_STATUS,
} from '../../utils/constants.js';
import {
  generateAccessToken,
  generateRandomResetToken,
  generateRefreshToken,
  hashToken,
  verifyRefreshToken,
} from '../../utils/generateTokens.js';
import { getPermissionCodesForRole, getSystemRoleByCode } from '../../utils/rbacHelpers.js';

async function persistRefreshToken({ user, familyId, ip, userAgent }) {
  const { token, familyId: assignedFamilyId, expiresAt } = generateRefreshToken(user, familyId);
  await RefreshToken.create({
    userId: user._id,
    tokenHash: hashToken(token),
    familyId: assignedFamilyId,
    expiresAt,
    createdByIp: ip || null,
    userAgent: userAgent || null,
  });
  return { refreshToken: token, expiresAt };
}

async function getTenantMembershipsSummary(userId) {
  const memberships = await TenantMembership.find({
    userId,
    membershipStatus: MEMBERSHIP_STATUS.ACTIVE,
  })
    .populate({ path: 'tenantId', select: 'name code status' })
    .populate({ path: 'roleId', select: 'name code scope status' })
    .lean();

  const activeMemberships = memberships.filter(
    (m) => m.tenantId?.status === ENTITY_STATUS.ACTIVE && m.roleId?.status === ENTITY_STATUS.ACTIVE
  );

  const enriched = await Promise.all(
    activeMemberships.map(async (membership) => {
      const assignments = await BranchAssignment.find({
        membershipId: membership._id,
        status: ENTITY_STATUS.ACTIVE,
      })
        .populate({ path: 'propertyId', select: 'name code city status' })
        .lean();

      return {
        membershipId: membership._id,
        tenant: membership.tenantId,
        role: membership.roleId,
        assignedBranches: assignments
          .filter((a) => a.propertyId?.status === ENTITY_STATUS.ACTIVE)
          .map((a) => ({
            assignmentId: a._id,
            branch: a.propertyId,
            assignedAt: a.assignedAt,
          })),
      };
    })
  );

  return enriched;
}

export async function registerCustomer({ name, email, password, phone, requestedAccountType }) {
  if (requestedAccountType && requestedAccountType !== ACCOUNT_TYPES.CUSTOMER) {
    throw new ApiError(403, 'Public registration is restricted to CUSTOMER accounts only.');
  }

  const existing = await User.findOne({ email: email.toLowerCase() });
  if (existing) {
    throw new ApiError(409, 'An account with this email already exists.');
  }

  const user = await User.create({
    name,
    email,
    password,
    phone: phone || null,
    accountType: ACCOUNT_TYPES.CUSTOMER,
    status: USER_STATUS.ACTIVE,
  });

  return { user: user.toJSON() };
}

export async function loginUser({ email, password, ip, userAgent }) {
  const user = await User.findOne({ email: email.toLowerCase() }).select('+password');
  if (!user) {
    throw new ApiError(401, 'Invalid email or password.');
  }

  if (user.status !== USER_STATUS.ACTIVE) {
    throw new ApiError(403, `Account is ${user.status}. Please contact support or an administrator.`);
  }

  const isMatch = await user.comparePassword(password);
  if (!isMatch) {
    throw new ApiError(401, 'Invalid email or password.');
  }

  let memberships = [];
  if (user.accountType === ACCOUNT_TYPES.TENANT_USER) {
    memberships = await getTenantMembershipsSummary(user._id);
    if (memberships.length === 0) {
      throw new ApiError(403, 'No active tenant membership found for this account.');
    }
  }

  user.lastLoginAt = new Date();
  await user.save();

  const accessToken = generateAccessToken(user);
  const { refreshToken, expiresAt } = await persistRefreshToken({ user, ip, userAgent });

  return {
    user: user.toJSON(),
    accessToken,
    refreshToken,
    refreshExpiresAt: expiresAt,
    memberships,
  };
}

export async function rotateRefreshToken({ rawRefreshToken, ip, userAgent }) {
  if (!rawRefreshToken) {
    throw new ApiError(401, 'Refresh token is missing.');
  }

  let decoded;
  try {
    decoded = verifyRefreshToken(rawRefreshToken);
  } catch {
    throw new ApiError(401, 'Invalid or expired refresh token.');
  }

  const tokenHash = hashToken(rawRefreshToken);
  const existingRecord = await RefreshToken.findOne({ tokenHash });

  if (!existingRecord) {
    // Possible reuse of an old or unknown token: revoke family if present
    if (decoded?.familyId) {
      await RefreshToken.updateMany(
        { familyId: decoded.familyId, revokedAt: null },
        { $set: { revokedAt: new Date() } }
      );
    }
    throw new ApiError(401, 'Refresh token is unrecognized or has been revoked.');
  }

  if (existingRecord.revokedAt) {
    // Token reuse detected -> revoke entire token family
    await RefreshToken.updateMany(
      { familyId: existingRecord.familyId, revokedAt: null },
      { $set: { revokedAt: new Date() } }
    );
    throw new ApiError(401, 'Refresh token reuse detected. All sessions in this family were revoked.');
  }

  if (existingRecord.expiresAt <= new Date()) {
    throw new ApiError(401, 'Refresh token has expired.');
  }

  const user = await User.findById(existingRecord.userId);
  if (!user || user.status !== USER_STATUS.ACTIVE) {
    existingRecord.revokedAt = new Date();
    await existingRecord.save();
    throw new ApiError(403, 'User account is inactive or unavailable.');
  }

  const { token: newRefreshToken, expiresAt } = generateRefreshToken(user, existingRecord.familyId);
  const newTokenHash = hashToken(newRefreshToken);

  existingRecord.revokedAt = new Date();
  existingRecord.replacedByTokenHash = newTokenHash;
  await existingRecord.save();

  await RefreshToken.create({
    userId: user._id,
    tokenHash: newTokenHash,
    familyId: existingRecord.familyId,
    expiresAt,
    createdByIp: ip || null,
    userAgent: userAgent || null,
  });

  const accessToken = generateAccessToken(user);

  return {
    accessToken,
    refreshToken: newRefreshToken,
    refreshExpiresAt: expiresAt,
  };
}

export async function logoutUser({ rawRefreshToken }) {
  if (!rawRefreshToken) {
    return;
  }

  const tokenHash = hashToken(rawRefreshToken);
  await RefreshToken.updateOne(
    { tokenHash, revokedAt: null },
    { $set: { revokedAt: new Date() } }
  );
}

export async function initiateForgotPassword({ email }) {
  const user = await User.findOne({ email: email.toLowerCase(), status: USER_STATUS.ACTIVE });
  if (!user) {
    return { processed: true };
  }

  const rawResetToken = generateRandomResetToken();
  user.passwordResetTokenHash = hashToken(rawResetToken);
  user.passwordResetExpiresAt = new Date(Date.now() + 15 * 60 * 1000);
  await user.save();

  // Email delivery integration will be connected in the notification phase.
  return { processed: true };
}

export async function resetUserPassword({ token, newPassword }) {
  const tokenHash = hashToken(token);
  const user = await User.findOne({
    passwordResetTokenHash: tokenHash,
    passwordResetExpiresAt: { $gt: new Date() },
  }).select('+password +passwordResetTokenHash +passwordResetExpiresAt');

  if (!user) {
    throw new ApiError(400, 'Password reset token is invalid or has expired.');
  }

  user.password = newPassword;
  user.passwordResetTokenHash = null;
  user.passwordResetExpiresAt = null;
  await user.save();

  await RefreshToken.updateMany(
    { userId: user._id, revokedAt: null },
    { $set: { revokedAt: new Date() } }
  );
}

export async function getCurrentUserProfile(user) {
  const profile = {
    user: user.toJSON(),
  };

  if (user.accountType === ACCOUNT_TYPES.TENANT_USER) {
    profile.memberships = await getTenantMembershipsSummary(user._id);
  } else if (user.accountType === ACCOUNT_TYPES.SUPER_ADMIN) {
    const role = await getSystemRoleByCode(SYSTEM_ROLE_CODES.SUPER_ADMIN);
    profile.role = role;
    profile.permissions = role ? Array.from(await getPermissionCodesForRole(role._id)) : [];
  } else if (user.accountType === ACCOUNT_TYPES.CUSTOMER) {
    const role = await getSystemRoleByCode(SYSTEM_ROLE_CODES.CUSTOMER);
    profile.role = role;
    profile.permissions = role ? Array.from(await getPermissionCodesForRole(role._id)) : [];
  }

  return profile;
}
