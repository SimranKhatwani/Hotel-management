import { RateRule, RoomCategory } from '../models/index.js';
import { ApiError } from '../utils/apiError.js';
import { ENTITY_STATUS, RATE_TYPES } from '../utils/constants.js';
import { normalizeUtcDayStart } from '../utils/dateHelpers.js';
import {
  assertPropertyAccess,
  getAccessibleBranchFilter,
  isValidObjectId,
  parsePagination,
} from '../utils/rbacHelpers.js';

function daysOverlap(daysA = [], daysB = []) {
  // Empty array means rule applies to all days of week (0-6)
  if (daysA.length === 0 || daysB.length === 0) return true;
  const setB = new Set(daysB);
  return daysA.some((d) => setB.has(d));
}

/**
 * Deterministic nightly pricing engine:
 * Filters active rules covering `date`, picks highest priority -> day-of-week specific > all days -> narrowest range.
 */
export function calculateNightlyRate({ basePrice, date, activeRules = [] }) {
  const dayStart = normalizeUtcDayStart(date);
  const dayOfWeek = dayStart.getUTCDay();

  const matching = activeRules.filter((rule) => {
    const start = normalizeUtcDayStart(rule.startDate);
    const end = normalizeUtcDayStart(rule.endDate);
    if (dayStart < start || dayStart > end) return false;
    if (Array.isArray(rule.daysOfWeek) && rule.daysOfWeek.length > 0) {
      return rule.daysOfWeek.includes(dayOfWeek);
    }
    return true;
  });

  if (matching.length === 0) {
    return Number(basePrice.toFixed(2));
  }

  matching.sort((a, b) => {
    const prioDiff = (b.priority || 0) - (a.priority || 0);
    if (prioDiff !== 0) return prioDiff;

    const aDaySpecific = a.daysOfWeek?.length > 0 ? 1 : 0;
    const bDaySpecific = b.daysOfWeek?.length > 0 ? 1 : 0;
    if (bDaySpecific !== aDaySpecific) return bDaySpecific - aDaySpecific;

    const aSpan = new Date(a.endDate) - new Date(a.startDate);
    const bSpan = new Date(b.endDate) - new Date(b.startDate);
    return aSpan - bSpan;
  });

  const winner = matching[0];
  if (winner.rateType === RATE_TYPES.FIXED) {
    return Number(Math.max(0, winner.price).toFixed(2));
  }

  // PERCENTAGE: positive adds surcharge (e.g., +20 => +20%), negative gives seasonal discount
  const adjusted = basePrice * (1 + winner.price / 100);
  return Number(Math.max(0, adjusted).toFixed(2));
}

/**
 * Computes average nightly rate and total stay room price across [checkIn, checkOut).
 */
export function calculateStayPricing({ basePrice, checkIn, checkOut, activeRules = [] }) {
  const start = normalizeUtcDayStart(checkIn);
  const end = normalizeUtcDayStart(checkOut);
  const nights = [];

  for (let cursor = new Date(start); cursor < end; cursor.setUTCDate(cursor.getUTCDate() + 1)) {
    const nightlyRate = calculateNightlyRate({ basePrice, date: cursor, activeRules });
    nights.push({
      date: cursor.toISOString().slice(0, 10),
      rate: nightlyRate,
    });
  }

  const totalAmount = Number(nights.reduce((sum, n) => sum + n.rate, 0).toFixed(2));
  const numberOfNights = nights.length;
  const averageNightlyRate = numberOfNights > 0 ? Number((totalAmount / numberOfNights).toFixed(2)) : 0;

  return {
    numberOfNights,
    totalAmount,
    averageNightlyRate,
    nightlyBreakdown: nights,
  };
}

/**
 * Resolves the effective base price for a specific room (priceOverride takes precedence over category.basePrice).
 */
export function resolveEffectiveRoomBasePrice(room, category) {
  if (room?.priceOverride !== null && room?.priceOverride !== undefined) {
    return room.priceOverride;
  }
  return category?.basePrice ?? 0;
}

/**
 * Computes consistent room stay pricing using room.priceOverride (when set) or category.basePrice,
 * combined with matching RateRules across [checkIn, checkOut).
 */
export function calculateRoomStayPricing({ room, category, checkIn, checkOut, activeRules = [] }) {
  const effectiveBasePrice = resolveEffectiveRoomBasePrice(room, category);
  const pricing = calculateStayPricing({
    basePrice: effectiveBasePrice,
    checkIn,
    checkOut,
    activeRules,
  });

  return {
    effectiveBasePrice,
    hasPriceOverride: room?.priceOverride !== null && room?.priceOverride !== undefined,
    ...pricing,
  };
}

async function assertNoAmbiguousRuleOverlap({
  propertyId,
  categoryId,
  startDate,
  endDate,
  daysOfWeek,
  priority,
  excludeRuleId = null,
}) {
  const query = {
    propertyId,
    categoryId,
    status: ENTITY_STATUS.ACTIVE,
    priority: priority || 0,
    startDate: { $lte: endDate },
    endDate: { $gte: startDate },
  };
  if (excludeRuleId) {
    query._id = { $ne: excludeRuleId };
  }

  const candidates = await RateRule.find(query).lean();
  const requestedIsAllDays = (daysOfWeek || []).length === 0;

  for (const existing of candidates) {
    const existingIsAllDays = (existing.daysOfWeek || []).length === 0;
    // Same specificity + same priority + overlapping dates + overlapping days => ambiguous!
    if (requestedIsAllDays === existingIsAllDays && daysOverlap(daysOfWeek, existing.daysOfWeek)) {
      throw new ApiError(
        409,
        'Conflicting active rate rule with identical priority and overlapping dates/days. Adjust dates, daysOfWeek, or priority.'
      );
    }
  }
}

export async function createRateRule({ tenantId, propertyId, payload }) {
  if (!isValidObjectId(payload.categoryId)) {
    throw new ApiError(400, 'Invalid categoryId format.');
  }

  const category = await RoomCategory.findOne({
    _id: payload.categoryId,
    tenantId,
    propertyId,
  }).lean();
  if (!category) {
    throw new ApiError(404, 'Room category not found in this branch.');
  }

  const startDate = normalizeUtcDayStart(payload.startDate);
  const endDate = normalizeUtcDayStart(payload.endDate);
  if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime()) || endDate < startDate) {
    throw new ApiError(400, 'Invalid date range: endDate must be on or after startDate.');
  }

  const rateType = (payload.rateType || RATE_TYPES.FIXED).toUpperCase();
  if (rateType === RATE_TYPES.FIXED && payload.price < 0) {
    throw new ApiError(400, 'Fixed rate price cannot be negative.');
  }
  if (rateType === RATE_TYPES.PERCENTAGE && payload.price < -100) {
    throw new ApiError(400, 'Percentage adjustment cannot be less than -100%.');
  }

  const daysOfWeek = payload.daysOfWeek || [];
  const priority = payload.priority ?? 0;

  await assertNoAmbiguousRuleOverlap({
    propertyId,
    categoryId: category._id,
    startDate,
    endDate,
    daysOfWeek,
    priority,
  });

  const rule = await RateRule.create({
    tenantId,
    propertyId,
    categoryId: category._id,
    name: payload.name?.trim() || '',
    startDate,
    endDate,
    price: payload.price,
    rateType,
    daysOfWeek,
    priority,
    status: payload.status ? payload.status.toUpperCase() : ENTITY_STATUS.ACTIVE,
  });

  return { rateRule: rule.toJSON() };
}

export async function listRateRules({ tenantId, callerUser, callerRole, membership, query }) {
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
    filter.propertyId = branchFilter;
  }

  if (query.categoryId) {
    if (!isValidObjectId(query.categoryId)) {
      throw new ApiError(400, 'Invalid categoryId filter.');
    }
    filter.categoryId = query.categoryId;
  }
  if (query.status) {
    filter.status = query.status.toUpperCase();
  }

  const [rates, total] = await Promise.all([
    RateRule.find(filter)
      .populate({ path: 'categoryId', select: 'name basePrice' })
      .sort({ startDate: 1, priority: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    RateRule.countDocuments(filter),
  ]);

  return {
    rates,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
}

export async function getRateRuleById({ rateId, tenantId, callerUser, callerRole, membership }) {
  if (!isValidObjectId(rateId)) {
    throw new ApiError(400, 'Invalid rate rule ID format.');
  }

  const rateRule = await RateRule.findOne({ _id: rateId, tenantId })
    .populate({ path: 'categoryId', select: 'name basePrice' })
    .lean();
  if (!rateRule) {
    throw new ApiError(404, 'Rate rule not found.');
  }

  await assertPropertyAccess({
    propertyId: rateRule.propertyId,
    tenantId,
    callerUser,
    callerRole,
    membership,
  });

  return { rateRule };
}

export async function updateRateRule({
  rateId,
  tenantId,
  payload,
  callerUser,
  callerRole,
  membership,
}) {
  if (!isValidObjectId(rateId)) {
    throw new ApiError(400, 'Invalid rate rule ID format.');
  }

  const rule = await RateRule.findOne({ _id: rateId, tenantId });
  if (!rule) {
    throw new ApiError(404, 'Rate rule not found.');
  }

  await assertPropertyAccess({
    propertyId: rule.propertyId,
    tenantId,
    callerUser,
    callerRole,
    membership,
  });

  const nextStart = payload.startDate ? normalizeUtcDayStart(payload.startDate) : rule.startDate;
  const nextEnd = payload.endDate ? normalizeUtcDayStart(payload.endDate) : rule.endDate;
  if (nextEnd < nextStart) {
    throw new ApiError(400, 'endDate must be on or after startDate.');
  }

  const nextDays = payload.daysOfWeek !== undefined ? payload.daysOfWeek : rule.daysOfWeek;
  const nextPriority = payload.priority !== undefined ? payload.priority : rule.priority;
  const nextStatus = payload.status ? payload.status.toUpperCase() : rule.status;

  if (nextStatus === ENTITY_STATUS.ACTIVE) {
    await assertNoAmbiguousRuleOverlap({
      propertyId: rule.propertyId,
      categoryId: rule.categoryId,
      startDate: nextStart,
      endDate: nextEnd,
      daysOfWeek: nextDays,
      priority: nextPriority,
      excludeRuleId: rule._id,
    });
  }

  const nextRateType = payload.rateType ? payload.rateType.toUpperCase() : rule.rateType;
  const nextPrice = payload.price !== undefined ? Number(payload.price) : rule.price;
  if (nextRateType === RATE_TYPES.FIXED && (!Number.isFinite(nextPrice) || nextPrice < 0)) {
    throw new ApiError(400, 'FIXED rate rule price must be >= 0.');
  }
  if (nextRateType === RATE_TYPES.PERCENTAGE && (!Number.isFinite(nextPrice) || nextPrice < -100)) {
    throw new ApiError(400, 'PERCENTAGE adjustment cannot be less than -100%.');
  }

  if (payload.name !== undefined) rule.name = payload.name.trim();
  rule.startDate = nextStart;
  rule.endDate = nextEnd;
  rule.price = nextPrice;
  rule.rateType = nextRateType;
  rule.daysOfWeek = nextDays;
  rule.priority = nextPriority;
  rule.status = nextStatus;

  await rule.save();
  return { rateRule: rule.toJSON() };
}

export async function deleteRateRule({ rateId, tenantId, callerUser, callerRole, membership }) {
  if (!isValidObjectId(rateId)) {
    throw new ApiError(400, 'Invalid rate rule ID format.');
  }

  const rule = await RateRule.findOne({ _id: rateId, tenantId });
  if (!rule) {
    throw new ApiError(404, 'Rate rule not found.');
  }

  await assertPropertyAccess({
    propertyId: rule.propertyId,
    tenantId,
    callerUser,
    callerRole,
    membership,
  });

  await RateRule.deleteOne({ _id: rule._id });
}
