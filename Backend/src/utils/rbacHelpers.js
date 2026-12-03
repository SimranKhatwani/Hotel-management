import mongoose from 'mongoose';
import { Role, RolePermission } from '../models/index.js';
import { ENTITY_STATUS } from './constants.js';

/**
 * Fetches active permission codes assigned to a given roleId.
 */
export async function getPermissionCodesForRole(roleId) {
  const mappings = await RolePermission.find({ roleId })
    .populate({ path: 'permissionId', select: 'code' })
    .lean();

  const codes = new Set();
  for (const mapping of mappings) {
    if (mapping.permissionId?.code) {
      codes.add(mapping.permissionId.code);
    }
  }
  return codes;
}

/**
 * Fetches a system role by its unique code.
 */
export async function getSystemRoleByCode(code) {
  return Role.findOne({
    code: code.toUpperCase(),
    tenantId: null,
    status: ENTITY_STATUS.ACTIVE,
  }).lean();
}

export function isValidObjectId(value) {
  return typeof value === 'string' ? mongoose.Types.ObjectId.isValid(value) : value instanceof mongoose.Types.ObjectId;
}

/**
 * Parses standard page/limit pagination query parameters with safe upper bounds.
 */
export function parsePagination(query = {}, { defaultLimit = 20, maxLimit = 100 } = {}) {
  const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
  const rawLimit = Number.parseInt(query.limit, 10) || defaultLimit;
  const limit = Math.min(maxLimit, Math.max(1, rawLimit));
  const skip = (page - 1) * limit;
  return { page, limit, skip };
}
