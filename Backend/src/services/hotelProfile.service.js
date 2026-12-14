import { Property } from '../models/index.js';
import { ApiError } from '../utils/apiError.js';
import { ENTITY_STATUS } from '../utils/constants.js';
import { getAccessibleBranchFilter, parsePagination } from '../utils/rbacHelpers.js';

const REQUIRED_PUBLISH_FIELDS = ['hotelName', 'email', 'phone', 'address', 'city'];

const PROFILE_FIELDS = [
  'hotelName',
  'slug',
  'description',
  'email',
  'phone',
  'address',
  'city',
  'state',
  'country',
  'pincode',
  'GSTIN',
  'gstRate',
  'checkInTime',
  'checkOutTime',
  'roomServiceSettings',
  'amenities',
  'policies',
  'images',
  'isPublished',
];

export async function listHotelProfiles({ tenantId, callerUser, callerRole, membership, query }) {
  const { page, limit, skip } = parsePagination(query);
  const filter = { tenantId };

  const branchFilter = await getAccessibleBranchFilter({
    tenantId,
    callerUser,
    callerRole,
    membership,
    requestedPropertyId: query.propertyId || null,
  });

  if (branchFilter !== null) {
    filter._id = branchFilter;
  }

  const [profiles, total] = await Promise.all([
    Property.find(filter).sort({ createdAt: 1 }).skip(skip).limit(limit).lean(),
    Property.countDocuments(filter),
  ]);

  return {
    profiles,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
}

export async function upsertHotelProfile(branch, payload) {
  if (!branch) {
    throw new ApiError(404, 'Property not found.');
  }

  if (payload.status !== undefined) {
    throw new ApiError(
      403,
      'Branch status cannot be modified via hotel-profile. Use authorized branch management endpoints.'
    );
  }

  for (const field of PROFILE_FIELDS) {
    if (payload[field] !== undefined) {
      if (field === 'roomServiceSettings' && typeof payload[field] === 'object' && payload[field] !== null) {
        const current = branch.roomServiceSettings?.toObject?.() || branch.roomServiceSettings || {};
        branch.roomServiceSettings = {
          enabled: payload[field].enabled !== undefined ? Boolean(payload[field].enabled) : current.enabled ?? true,
          startTime: String(payload[field].startTime ?? current.startTime ?? '00:00').trim() || '00:00',
          endTime: String(payload[field].endTime ?? current.endTime ?? '23:59').trim() || '23:59',
          minOrderAmount: Math.max(0, Number(payload[field].minOrderAmount ?? current.minOrderAmount ?? 0) || 0),
          serviceChargeRate: Math.min(30, Math.max(0, Number(payload[field].serviceChargeRate ?? current.serviceChargeRate ?? 0) || 0)),
        };
      } else if (typeof payload[field] === 'string') {
        branch[field] = payload[field].trim();
      } else {
        branch[field] = payload[field];
      }
    }
  }

  if (branch.isPublished) {
    if (branch.status !== ENTITY_STATUS.ACTIVE) {
      throw new ApiError(400, 'Inactive hotel branches cannot be published.');
    }

    const missingFields = REQUIRED_PUBLISH_FIELDS.filter((field) => {
      const val = branch[field];
      return !val || String(val).trim().length === 0;
    });

    if (missingFields.length > 0) {
      throw new ApiError(
        400,
        `Cannot publish hotel profile. Missing required fields: ${missingFields.join(', ')}.`
      );
    }
  }

  await branch.save();
  return { profile: branch.toJSON() };
}
