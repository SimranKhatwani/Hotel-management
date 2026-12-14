import mongoose from 'mongoose';
import { Booking, DiningOrder, Folio, FolioCharge, Payment } from '../models/index.js';
import { DINING_ORDER_STATUS, DINING_ORDER_TYPES, DINING_PAYMENT_STATUS } from '../models/diningOrder.model.js';
import { ApiError } from '../utils/apiError.js';
import {
  ACCOUNT_TYPES,
  BOOKING_PAYMENT_STATUS,
  FOLIO_CHARGE_TYPES,
  FOLIO_STATUS,
  INVOICE_STATUS,
  PAYMENT_STATUS,
  PAYMENT_TYPES,
} from '../utils/constants.js';
import {
  assertPropertyAccess,
  getAccessibleBranchFilter,
  isValidObjectId,
  parsePagination,
} from '../utils/rbacHelpers.js';
import { sessionOpts, withTransaction } from '../utils/transactionHelper.js';
import { emitToProperty, emitToUser } from '../realtime/socket.js';

export function round2(value) {
  return Number((Math.round((Number(value) + Number.EPSILON) * 100) / 100).toFixed(2));
}

export const SERVICE_GST_RATE = 0.18;

/**
 * Ensures a Folio exists for the given booking, recalculates charges, payments, and balances,
 * and keeps Booking.paymentStatus + finalized Invoice paidAmount/balanceDue/status in sync.
 */
export async function ensureAndRecalculateFolio(bookingId, session = null) {
  const booking = await Booking.findById(bookingId).session(session);
  if (!booking) throw new ApiError(404, 'Booking not found.');

  let folio = await Folio.findOne({ bookingId: booking._id }).session(session);
  if (!folio) {
    const roomBaseAfterDiscount = round2(Math.max(0, booking.subtotal - (booking.discountAmount || 0)));
    const roomTax = round2(booking.taxAmount || 0);
    const initialRoomCharge = round2(roomBaseAfterDiscount + roomTax);

    const [created] = await Folio.create(
      [
        {
          tenantId: booking.tenantId,
          propertyId: booking.propertyId,
          bookingId: booking._id,
          totalCharges: initialRoomCharge,
          totalPaid: 0,
          balance: initialRoomCharge,
          balanceDue: initialRoomCharge,
          status: FOLIO_STATUS.OPEN,
        },
      ],
      sessionOpts(session)
    );
    folio = created;

    await FolioCharge.create(
      [
        {
          folioId: folio._id,
          chargeType: FOLIO_CHARGE_TYPES.ROOM,
          baseAmount: roomBaseAfterDiscount,
          taxAmount: roomTax,
          amount: initialRoomCharge,
          description: `Room stay (${booking.numberOfRooms} room(s), net after discount & tax)`,
          referenceId: booking._id,
        },
      ],
      sessionOpts(session)
    );
  } else {
    const roomBaseAfterDiscount = round2(Math.max(0, booking.subtotal - (booking.discountAmount || 0)));
    const roomTax = round2(booking.taxAmount || 0);
    const updatedRoomCharge = round2(roomBaseAfterDiscount + roomTax);

    const existingRoomCharge = await FolioCharge.findOne({
      folioId: folio._id,
      chargeType: FOLIO_CHARGE_TYPES.ROOM,
      referenceId: booking._id,
    }).session(session);

    if (
      existingRoomCharge &&
      (existingRoomCharge.baseAmount !== roomBaseAfterDiscount ||
        existingRoomCharge.taxAmount !== roomTax ||
        existingRoomCharge.amount !== updatedRoomCharge)
    ) {
      existingRoomCharge.baseAmount = roomBaseAfterDiscount;
      existingRoomCharge.taxAmount = roomTax;
      existingRoomCharge.amount = updatedRoomCharge;
      existingRoomCharge.description = `Room stay (${booking.numberOfRooms} room(s), net after discount & tax)`;
      await existingRoomCharge.save(sessionOpts(session));
    }
  }

  const charges = await FolioCharge.find({ folioId: folio._id }).session(session).lean();
  const payments = await Payment.find({
    bookingId: booking._id,
    paymentType: { $ne: PAYMENT_TYPES.REFUND },
    status: {
      $in: [
        PAYMENT_STATUS.SUCCESS,
        PAYMENT_STATUS.PARTIALLY_REFUNDED,
        PAYMENT_STATUS.REFUNDED,
      ],
    },
  })
    .session(session)
    .lean();

  const totalCharges = round2(charges.reduce((sum, c) => sum + c.amount, 0));
  const netPaid = round2(
    payments.reduce((sum, p) => sum + Math.max(0, p.amount - (p.refundedAmount || 0)), 0)
  );
  const grossPaid = round2(payments.reduce((sum, p) => sum + p.amount, 0));
  const totalRefunded = round2(
    payments.reduce((sum, p) => sum + (p.refundedAmount || 0), 0)
  );
  const balance = round2(totalCharges - netPaid);
  const balanceDue = round2(Math.max(0, balance));

  folio.totalCharges = totalCharges;
  folio.totalPaid = netPaid;
  folio.balance = balance;
  folio.balanceDue = balanceDue;
  if (folio.status !== FOLIO_STATUS.CLOSED) {
    folio.status = balanceDue <= 0 ? FOLIO_STATUS.SETTLED : FOLIO_STATUS.OPEN;
  }
  await folio.save(sessionOpts(session));

  // Sync booking paymentStatus accurately
  if (totalRefunded > 0 && netPaid === 0 && grossPaid > 0) {
    booking.paymentStatus = BOOKING_PAYMENT_STATUS.REFUNDED;
  } else if (totalRefunded > 0 && netPaid > 0) {
    booking.paymentStatus = BOOKING_PAYMENT_STATUS.PARTIALLY_REFUNDED;
  } else if (netPaid <= 0) {
    booking.paymentStatus = BOOKING_PAYMENT_STATUS.UNPAID;
  } else if (balanceDue <= 0) {
    booking.paymentStatus = BOOKING_PAYMENT_STATUS.PAID;
  } else {
    booking.paymentStatus = BOOKING_PAYMENT_STATUS.PARTIALLY_PAID;
  }
  await booking.save(sessionOpts(session));

  // Sync existing finalized/paid invoice balances when payments/refunds occur
  const InvoiceModel = mongoose.models.Invoice;
  if (InvoiceModel) {
    const invoice = await InvoiceModel.findOne({ bookingId: booking._id }).session(session);
    if (invoice && [INVOICE_STATUS.FINALIZED, INVOICE_STATUS.PAID].includes(invoice.status)) {
      const invoiceBalanceDue = round2(Math.max(0, invoice.grandTotal - netPaid));
      invoice.paidAmount = netPaid;
      invoice.balanceDue = invoiceBalanceDue;
      invoice.status = invoiceBalanceDue <= 0 ? INVOICE_STATUS.PAID : INVOICE_STATUS.FINALIZED;
      await invoice.save(sessionOpts(session));
    }
  }

  // Keep folio-posted Room Service order payment statuses synced with overall folio settlement
  await DiningOrder.updateMany(
    {
      bookingId: booking._id,
      orderType: DINING_ORDER_TYPES.ROOM_SERVICE,
      folioPosted: true,
      status: { $ne: DINING_ORDER_STATUS.CANCELLED },
    },
    {
      $set: {
        paymentStatus:
          balanceDue <= 0 && netPaid > 0
            ? DINING_PAYMENT_STATUS.PAID
            : DINING_PAYMENT_STATUS.CHARGED_TO_ROOM,
      },
    },
    sessionOpts(session)
  );

  return { folio, charges };
}

export async function addChargeToFolio({
  folioId,
  tenantId,
  payload,
  callerUser,
  callerRole,
  membership,
}) {
  if (!isValidObjectId(folioId)) throw new ApiError(400, 'Invalid folio ID format.');

  const existingFolio = await Folio.findOne({ _id: folioId, tenantId }).lean();
  if (!existingFolio) throw new ApiError(404, 'Folio not found.');

  await assertPropertyAccess({
    propertyId: existingFolio.propertyId,
    tenantId,
    callerUser,
    callerRole,
    membership,
  });

  if (existingFolio.status === FOLIO_STATUS.CLOSED) {
    throw new ApiError(400, 'Cannot add charges to a closed folio.');
  }

  const baseAmount = round2(Number(payload.amount));
  if (!Number.isFinite(baseAmount) || baseAmount <= 0) {
    throw new ApiError(400, 'Charge amount must be greater than zero.');
  }

  const taxRate = payload.taxRate !== undefined ? Number(payload.taxRate) : SERVICE_GST_RATE;
  if (!Number.isFinite(taxRate) || taxRate < 0 || taxRate > 1) {
    throw new ApiError(400, 'taxRate must be between 0 and 1.');
  }

  const taxAmount =
    payload.taxAmount !== undefined
      ? round2(Number(payload.taxAmount))
      : round2(baseAmount * taxRate);
  if (!Number.isFinite(taxAmount) || taxAmount < 0) {
    throw new ApiError(400, 'taxAmount cannot be negative.');
  }

  const totalChargeAmount = round2(baseAmount + taxAmount);

  return withTransaction(async (session) => {
    await FolioCharge.create(
      [
        {
          folioId: existingFolio._id,
          chargeType: payload.chargeType.toUpperCase(),
          baseAmount,
          taxAmount,
          amount: totalChargeAmount,
          description: payload.description.trim(),
          referenceId: payload.referenceId || null,
        },
      ],
      sessionOpts(session)
    );

    const updated = await ensureAndRecalculateFolio(existingFolio.bookingId, session);
    const payloadOut = { folio: updated.folio.toJSON(), charges: updated.charges };
    emitToProperty(
      { tenantId: existingFolio.tenantId, propertyId: existingFolio.propertyId },
      'folio:updated',
      { folioId: existingFolio._id, bookingId: existingFolio.bookingId }
    );
    emitToProperty(
      { tenantId: existingFolio.tenantId, propertyId: existingFolio.propertyId },
      'booking:updated',
      { bookingId: existingFolio.bookingId }
    );
    const bookingRow = await Booking.findById(existingFolio.bookingId).select('customerUserId').session(session).lean();
    if (bookingRow?.customerUserId) {
      emitToUser(bookingRow.customerUserId, 'folio:updated', { folioId: existingFolio._id, bookingId: existingFolio.bookingId });
      emitToUser(bookingRow.customerUserId, 'booking:updated', { bookingId: existingFolio.bookingId });
    }
    return payloadOut;
  });
}

export async function listFolios({ tenantId, callerUser, callerRole, membership, query }) {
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
  if (query.status) filter.status = query.status.toUpperCase();

  const [folios, total] = await Promise.all([
    Folio.find(filter)
      .populate({ path: 'bookingId', select: 'bookingNumber checkIn checkOut bookingStatus totalAmount' })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Folio.countDocuments(filter),
  ]);

  return {
    folios,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
  };
}

export async function getFolioById({ folioId, tenantId, callerUser, callerRole, membership }) {
  if (!isValidObjectId(folioId)) throw new ApiError(400, 'Invalid folio ID format.');

  const folio = await Folio.findOne({ _id: folioId, tenantId })
    .populate({ path: 'bookingId', select: 'bookingNumber checkIn checkOut bookingStatus totalAmount' })
    .lean();
  if (!folio) throw new ApiError(404, 'Folio not found.');

  await assertPropertyAccess({
    propertyId: folio.propertyId,
    tenantId,
    callerUser,
    callerRole,
    membership,
  });

  const charges = await FolioCharge.find({ folioId: folio._id }).sort({ createdAt: 1 }).lean();
  return { folio, charges };
}

export async function getFolioByBooking({
  bookingId,
  tenantId = null,
  callerUser,
  callerRole = null,
  membership = null,
}) {
  if (!isValidObjectId(bookingId)) throw new ApiError(400, 'Invalid bookingId format.');

  const bookingQuery =
    callerUser.accountType === ACCOUNT_TYPES.CUSTOMER
      ? { _id: bookingId, customerUserId: callerUser._id }
      : { _id: bookingId, tenantId };

  const booking = await Booking.findOne(bookingQuery).lean();
  if (!booking) throw new ApiError(404, 'Booking not found.');

  if (callerUser.accountType !== ACCOUNT_TYPES.CUSTOMER) {
    await assertPropertyAccess({
      propertyId: booking.propertyId,
      tenantId: booking.tenantId,
      callerUser,
      callerRole,
      membership,
    });
  }

  const { folio, charges } = await ensureAndRecalculateFolio(booking._id);
  return { folio: folio.toJSON(), charges };
}
