import { DiningTable, MENU_SECTIONS } from '../models/index.js';
import { ApiError } from '../utils/apiError.js';
import { ENTITY_STATUS } from '../utils/constants.js';
import { emitToProperty } from '../realtime/socket.js';
import {
  assertPropertyAccess,
  getAccessibleBranchFilter,
  isValidObjectId,
  parsePagination,
} from '../utils/rbacHelpers.js';

function normalizeSection(section) {
  const normalized = String(section || 'DINING').trim().toUpperCase();
  if (!MENU_SECTIONS.includes(normalized)) {
    throw new ApiError(400, 'Section must be DINING, HIGH_TEA, or POOLSIDE_DINING.');
  }
  return normalized;
}

export async function listDiningTables({ tenantId, callerUser, callerRole, membership, query = {} }) {
  const { page, limit, skip } = parsePagination(query);
  const filter = { tenantId };

  const branchFilter = await getAccessibleBranchFilter({
    tenantId,
    callerUser,
    callerRole,
    membership,
    requestedPropertyId: query.propertyId || null,
  });
  if (branchFilter !== null) filter.propertyId = branchFilter;
  if (query.section) filter.section = normalizeSection(query.section);
  if (query.status && query.status.toUpperCase() !== 'ALL') {
    filter.status = String(query.status).toUpperCase();
  }

  const [tables, total] = await Promise.all([
    DiningTable.find(filter)
      .sort({ section: 1, tableNumber: 1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    DiningTable.countDocuments(filter),
  ]);

  return {
    tables,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
  };
}

export async function createDiningTable({ tenantId, propertyId, payload }) {
  const section = normalizeSection(payload.section);
  const tableNumber = String(payload.tableNumber || '').trim();
  if (!tableNumber || tableNumber.length > 30) {
    throw new ApiError(400, 'Table number is required (max 30 characters).');
  }

  const duplicate = await DiningTable.findOne({
    propertyId,
    section,
    tableNumber: { $regex: `^${tableNumber.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, $options: 'i' },
  }).lean();
  if (duplicate) {
    throw new ApiError(409, `Table '${tableNumber}' already exists in ${section}.`);
  }

  const capacity = Number(payload.capacity || 4);
  if (!Number.isInteger(capacity) || capacity < 1 || capacity > 30) {
    throw new ApiError(400, 'Table seating capacity must be between 1 and 30.');
  }

  const table = await DiningTable.create({
    tenantId,
    propertyId,
    section,
    tableNumber,
    tableName: String(payload.tableName || '').trim(),
    capacity,
    locationLabel: String(payload.locationLabel || '').trim(),
    isAvailable: payload.isAvailable !== false,
    status: ENTITY_STATUS.ACTIVE,
  });

  emitToProperty({ tenantId, propertyId }, 'table-reservation:updated', { tableId: table._id });
  return { table: table.toJSON() };
}

export async function updateDiningTable({
  tableId,
  tenantId,
  payload,
  callerUser,
  callerRole,
  membership,
}) {
  if (!isValidObjectId(tableId)) throw new ApiError(400, 'Invalid table ID.');
  const table = await DiningTable.findOne({ _id: tableId, tenantId });
  if (!table) throw new ApiError(404, 'Dining table not found.');

  await assertPropertyAccess({
    propertyId: table.propertyId,
    tenantId,
    callerUser,
    callerRole,
    membership,
  });

  const nextSection = payload.section ? normalizeSection(payload.section) : table.section;
  const nextNumber = payload.tableNumber !== undefined ? String(payload.tableNumber).trim() : table.tableNumber;
  if (!nextNumber || nextNumber.length > 30) {
    throw new ApiError(400, 'Table number is required (max 30 characters).');
  }

  if (nextSection !== table.section || nextNumber.toLowerCase() !== table.tableNumber.toLowerCase()) {
    const duplicate = await DiningTable.findOne({
      _id: { $ne: table._id },
      propertyId: table.propertyId,
      section: nextSection,
      tableNumber: { $regex: `^${nextNumber.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, $options: 'i' },
    }).lean();
    if (duplicate) {
      throw new ApiError(409, `Table '${nextNumber}' already exists in ${nextSection}.`);
    }
  }

  table.section = nextSection;
  table.tableNumber = nextNumber;
  if (payload.tableName !== undefined) table.tableName = String(payload.tableName || '').trim();
  if (payload.capacity !== undefined) {
    const capacity = Number(payload.capacity);
    if (!Number.isInteger(capacity) || capacity < 1 || capacity > 30) {
      throw new ApiError(400, 'Table seating capacity must be between 1 and 30.');
    }
    table.capacity = capacity;
  }
  if (payload.locationLabel !== undefined) table.locationLabel = String(payload.locationLabel || '').trim();
  if (payload.isAvailable !== undefined) table.isAvailable = Boolean(payload.isAvailable);
  if (payload.status !== undefined) table.status = String(payload.status).toUpperCase();

  await table.save();
  emitToProperty({ tenantId, propertyId: table.propertyId }, 'table-reservation:updated', { tableId: table._id });
  return { table: table.toJSON() };
}

export async function deleteDiningTable({
  tableId,
  tenantId,
  callerUser,
  callerRole,
  membership,
}) {
  if (!isValidObjectId(tableId)) throw new ApiError(400, 'Invalid table ID.');
  const table = await DiningTable.findOne({ _id: tableId, tenantId });
  if (!table) throw new ApiError(404, 'Dining table not found.');

  await assertPropertyAccess({
    propertyId: table.propertyId,
    tenantId,
    callerUser,
    callerRole,
    membership,
  });

  table.status = ENTITY_STATUS.INACTIVE;
  table.isAvailable = false;
  await table.save();
  return { table: table.toJSON() };
}
