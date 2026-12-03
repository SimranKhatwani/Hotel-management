import { Permission } from '../../models/index.js';
import { parsePagination } from '../../utils/rbacHelpers.js';

export async function listPermissions(query) {
  const { page, limit, skip } = parsePagination(query, { defaultLimit: 50, maxLimit: 200 });
  const filter = {};

  if (query.module) {
    filter.module = query.module.toLowerCase().trim();
  }

  if (query.search) {
    const regex = new RegExp(query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ name: regex }, { code: regex }, { module: regex }];
  }

  const [items, total] = await Promise.all([
    Permission.find(filter).sort({ module: 1, code: 1 }).skip(skip).limit(limit).lean(),
    Permission.countDocuments(filter),
  ]);

  return {
    permissions: items,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
}
