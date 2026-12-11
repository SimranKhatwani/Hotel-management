import {
  Booking,
  FolioCharge,
  HotelService,
  ServiceOrder,
} from '../models/index.js';
import { ApiError } from '../utils/apiError.js';
import {
  BOOKING_STATUS,
  ENTITY_STATUS,
  SERVICE_ORDER_STATUS,
} from '../utils/constants.js';
import {
  assertPropertyAccess,
  getAccessibleBranchFilter,
  isValidObjectId,
  parsePagination,
} from '../utils/rbacHelpers.js';
import { sessionOpts, withTransaction } from '../utils/transactionHelper.js';
import { emitToProperty, emitToUser } from '../realtime/socket.js';
import { ensureAndRecalculateFolio, round2, SERVICE_GST_RATE } from './folio.service.js';

export async function createHotelService({ tenantId, propertyId, payload }) {
  const existing = await HotelService.findOne({ propertyId, name: payload.name.trim() });
  if (existing) {
    throw new ApiError(409, `Service '${payload.name.trim()}' already exists in this branch.`);
  }

  const service = await HotelService.create({
    tenantId,
    propertyId,
    name: payload.name.trim(),
    description: payload.description?.trim() || '',
    price: Number(payload.price),
    chargeType: payload.chargeType ? payload.chargeType.toUpperCase() : 'SERVICE',
    status: payload.status ? payload.status.toUpperCase() : ENTITY_STATUS.ACTIVE,
  });

  return { service: service.toJSON() };
}

export async function listHotelServices({ tenantId, callerUser, callerRole, membership, query }) {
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
  if (query.status) filter.status = query.status.toUpperCase();

  const [services, total] = await Promise.all([
    HotelService.find(filter).sort({ name: 1 }).skip(skip).limit(limit).lean(),
    HotelService.countDocuments(filter),
  ]);

  return {
    services,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
  };
}

export async function updateHotelService({
  serviceId,
  tenantId,
  payload,
  callerUser,
  callerRole,
  membership,
}) {
  if (!isValidObjectId(serviceId)) throw new ApiError(400, 'Invalid service ID format.');

  const service = await HotelService.findOne({ _id: serviceId, tenantId });
  if (!service) throw new ApiError(404, 'Hotel service not found.');

  await assertPropertyAccess({
    propertyId: service.propertyId,
    tenantId,
    callerUser,
    callerRole,
    membership,
  });

  if (payload.name !== undefined) service.name = payload.name.trim();
  if (payload.description !== undefined) service.description = payload.description.trim();
  if (payload.price !== undefined) service.price = Number(payload.price);
  if (payload.chargeType !== undefined) service.chargeType = payload.chargeType.toUpperCase();
  if (payload.status !== undefined) service.status = payload.status.toUpperCase();

  await service.save();
  return { service: service.toJSON() };
}

export async function deleteHotelService({
  serviceId,
  tenantId,
  callerUser,
  callerRole,
  membership,
}) {
  if (!isValidObjectId(serviceId)) throw new ApiError(400, 'Invalid service ID format.');

  const service = await HotelService.findOne({ _id: serviceId, tenantId });
  if (!service) throw new ApiError(404, 'Hotel service not found.');

  await assertPropertyAccess({
    propertyId: service.propertyId,
    tenantId,
    callerUser,
    callerRole,
    membership,
  });

  service.status = ENTITY_STATUS.INACTIVE;
  await service.save();
}

export async function createServiceOrder({
  tenantId,
  payload,
  callerUser,
  callerRole,
  membership,
}) {
  if (!isValidObjectId(payload.bookingId) || !isValidObjectId(payload.serviceId)) {
    throw new ApiError(400, 'Invalid bookingId or serviceId format.');
  }

  return withTransaction(async (session) => {
    const booking = await Booking.findOne({ _id: payload.bookingId, tenantId }).session(session);
    const service = await HotelService.findOne({
      _id: payload.serviceId,
      tenantId,
      status: ENTITY_STATUS.ACTIVE,
    }).session(session);

    if (!booking) throw new ApiError(404, 'Booking not found.');
    if (!service) throw new ApiError(404, 'Active hotel service not found.');

    if (booking.propertyId.toString() !== service.propertyId.toString()) {
      throw new ApiError(400, 'Service does not belong to the booking branch.');
    }

    await assertPropertyAccess({
      propertyId: booking.propertyId,
      tenantId,
      callerUser,
      callerRole,
      membership,
    });

    if ([BOOKING_STATUS.CANCELLED, BOOKING_STATUS.NO_SHOW].includes(booking.bookingStatus)) {
      throw new ApiError(400, `Cannot add service order to booking in '${booking.bookingStatus}' status.`);
    }

    const quantity = Number(payload.quantity || 1);
    if (!Number.isInteger(quantity) || quantity < 1) {
      throw new ApiError(400, 'Service quantity must be a positive integer.');
    }
    const unitPrice = round2(service.price);
    const baseAmount = round2(unitPrice * quantity);
    const taxRate = SERVICE_GST_RATE;
    const taxAmount = round2(baseAmount * taxRate);
    const totalAmount = round2(baseAmount + taxAmount);
    const addToFolio = payload.addToFolio !== false;

    const [order] = await ServiceOrder.create(
      [
        {
          tenantId,
          propertyId: booking.propertyId,
          bookingId: booking._id,
          serviceId: service._id,
          quantity,
          unitPrice,
          taxRate,
          taxAmount,
          totalAmount,
          status: SERVICE_ORDER_STATUS.PENDING,
          addedToFolio: addToFolio,
          notes: payload.notes?.trim() || '',
          createdBy: callerUser._id,
        },
      ],
      sessionOpts(session)
    );

    if (addToFolio) {
      const { folio } = await ensureAndRecalculateFolio(booking._id, session);
      await FolioCharge.create(
        [
          {
            folioId: folio._id,
            chargeType: service.chargeType || 'SERVICE',
            baseAmount,
            taxAmount,
            amount: totalAmount,
            description: `${service.name} x${quantity}`,
            referenceId: order._id,
          },
        ],
        sessionOpts(session)
      );
      await ensureAndRecalculateFolio(booking._id, session);
    }

    emitToProperty(
      { tenantId, propertyId: booking.propertyId },
      'folio:updated',
      { bookingId: booking._id, serviceOrderId: order._id }
    );
    emitToProperty(
      { tenantId, propertyId: booking.propertyId },
      'booking:updated',
      { bookingId: booking._id }
    );
    if (booking.customerUserId) {
      emitToUser(booking.customerUserId, 'booking:updated', { bookingId: booking._id });
    }
    return { serviceOrder: order.toJSON() };
  });
}

export async function listServiceOrders({ tenantId, callerUser, callerRole, membership, query }) {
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
  if (query.bookingId) {
    if (!isValidObjectId(query.bookingId)) throw new ApiError(400, 'Invalid bookingId filter.');
    filter.bookingId = query.bookingId;
  }
  if (query.status) filter.status = query.status.toUpperCase();

  const [serviceOrders, total] = await Promise.all([
    ServiceOrder.find(filter)
      .populate({ path: 'serviceId', select: 'name price chargeType' })
      .populate({ path: 'bookingId', select: 'bookingNumber' })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    ServiceOrder.countDocuments(filter),
  ]);

  return {
    serviceOrders,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
  };
}

export async function updateServiceOrderStatus({
  orderId,
  tenantId,
  status,
  callerUser,
  callerRole,
  membership,
}) {
  if (!isValidObjectId(orderId)) throw new ApiError(400, 'Invalid serviceOrder ID format.');

  const order = await ServiceOrder.findOne({ _id: orderId, tenantId });
  if (!order) throw new ApiError(404, 'Service order not found.');

  await assertPropertyAccess({
    propertyId: order.propertyId,
    tenantId,
    callerUser,
    callerRole,
    membership,
  });

  const nextStatus = status.toUpperCase();
  const currentStatus = String(order.status || '').toUpperCase();
  if (
    currentStatus === SERVICE_ORDER_STATUS.CANCELLED &&
    nextStatus !== SERVICE_ORDER_STATUS.CANCELLED
  ) {
    throw new ApiError(400, 'Cannot reopen a cancelled service order.');
  }
  if (
    currentStatus === SERVICE_ORDER_STATUS.DELIVERED &&
    nextStatus === SERVICE_ORDER_STATUS.CANCELLED
  ) {
    throw new ApiError(400, 'Cannot cancel a service order after delivery/billing.');
  }

  order.status = nextStatus;
  await order.save();
  emitToProperty(
    { tenantId: order.tenantId, propertyId: order.propertyId },
    'folio:updated',
    { bookingId: order.bookingId, serviceOrderId: order._id, status: order.status }
  );
  return { serviceOrder: order.toJSON() };
}
