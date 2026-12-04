import { Booking, Payment } from '../../models/index.js';
import { ApiError } from '../../utils/apiError.js';
import {
  ACCOUNT_TYPES,
  BOOKING_STATUS,
  PAYMENT_METHODS,
  PAYMENT_STATUS,
  PAYMENT_TYPES,
} from '../../utils/constants.js';
import {
  assertPropertyAccess,
  getAccessibleBranchFilter,
  isValidObjectId,
  parsePagination,
} from '../../utils/rbacHelpers.js';
import { sessionOpts, withTransaction } from '../../utils/transactionHelper.js';
import { recordAuditLog } from '../auditLogs/audit.service.js';
import { ensureAndRecalculateFolio } from '../folios/folio.service.js';
import { createNotification } from '../notifications/notification.service.js';
import { paymentAdapter } from './paymentAdapter.js';

export async function recordOrProcessPayment({
  tenantId = null,
  payload,
  callerUser,
  callerRole = null,
  membership = null,
  externalSession = null,
}) {
  if (!isValidObjectId(payload.bookingId)) {
    throw new ApiError(400, 'Invalid bookingId format.');
  }

  const isCustomer = callerUser.accountType === ACCOUNT_TYPES.CUSTOMER;
  const bookingQuery = isCustomer
    ? { _id: payload.bookingId, customerUserId: callerUser._id }
    : { _id: payload.bookingId, tenantId };

  const execute = async (session) => {
    const booking = await Booking.findOne(bookingQuery).session(session);
    if (!booking) {
      throw new ApiError(404, 'Booking not found.');
    }

    if (!isCustomer) {
      await assertPropertyAccess({
        propertyId: booking.propertyId,
        tenantId: booking.tenantId,
        callerUser,
        callerRole,
        membership,
      });
    }

    if (booking.bookingStatus === BOOKING_STATUS.CANCELLED) {
      throw new ApiError(400, 'Cannot process payment for a cancelled booking.');
    }

    const amount = Number(payload.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      throw new ApiError(400, 'Payment amount must be greater than zero.');
    }

    const method = payload.method.toUpperCase();
    if (isCustomer && method === PAYMENT_METHODS.PAY_AT_HOTEL) {
      // Customer selects Pay at Hotel -> creates PENDING payment record until settled at desk
      const { transactionId } = await paymentAdapter.charge({
        amount,
        method,
        bookingNumber: booking.bookingNumber,
      });

      const [pendingPayment] = await Payment.create(
        [
          {
            tenantId: booking.tenantId,
            propertyId: booking.propertyId,
            bookingId: booking._id,
            amount,
            method,
            status: PAYMENT_STATUS.PENDING,
            transactionId,
            paymentType: (payload.paymentType || PAYMENT_TYPES.FINAL).toUpperCase(),
            gatewayProvider: 'HOTEL_DESK',
            createdBy: callerUser._id,
          },
        ],
        sessionOpts(session)
      );

      return { payment: pendingPayment.toJSON(), booking: booking.toJSON() };
    }

    // Never trust frontend status='SUCCESS'; always execute through paymentAdapter
    const adapterOutcome = await paymentAdapter.charge({
      amount,
      method,
      bookingNumber: booking.bookingNumber,
      simulateFailure: Boolean(payload.simulateFailure),
    });

    const [payment] = await Payment.create(
      [
        {
          tenantId: booking.tenantId,
          propertyId: booking.propertyId,
          bookingId: booking._id,
          amount,
          method,
          status: adapterOutcome.status,
          transactionId: adapterOutcome.transactionId,
          paymentType: (payload.paymentType || PAYMENT_TYPES.FULL).toUpperCase(),
          gatewayProvider: adapterOutcome.gatewayProvider,
          failureReason: adapterOutcome.failureReason,
          paidAt: adapterOutcome.paidAt,
          createdBy: callerUser._id,
        },
      ],
      sessionOpts(session)
    );

    if (payment.status === PAYMENT_STATUS.SUCCESS) {
      await ensureAndRecalculateFolio(booking._id, session);

      await createNotification(
        {
          tenantId: booking.tenantId,
          propertyId: booking.propertyId,
          eventType: 'PAYMENT_CONFIRMED',
          title: `Payment Received (${booking.bookingNumber})`,
          message: `Payment of ${amount} via ${method} succeeded (${payment.transactionId}).`,
          entityType: 'Payment',
          entityId: payment._id,
        },
        session
      );
    }

    await recordAuditLog(
      {
        tenantId: booking.tenantId,
        propertyId: booking.propertyId,
        userId: callerUser._id,
        action: payment.status === PAYMENT_STATUS.SUCCESS ? 'PAYMENT_SUCCESS' : 'PAYMENT_FAILED',
        entityType: 'Payment',
        entityId: payment._id,
        metadata: {
          bookingId: booking._id,
          amount,
          method,
          transactionId: payment.transactionId,
        },
      },
      session
    );

    const updatedBooking = await Booking.findById(booking._id).session(session).lean();
    return { payment: payment.toJSON(), booking: updatedBooking };
  };

  if (externalSession) {
    return execute(externalSession);
  }
  return withTransaction(execute);
}

export async function listPayments({ tenantId, callerUser, callerRole, membership, query }) {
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
  if (query.method) filter.method = query.method.toUpperCase();
  if (query.bookingId) {
    if (!isValidObjectId(query.bookingId)) throw new ApiError(400, 'Invalid bookingId filter.');
    filter.bookingId = query.bookingId;
  }

  const [payments, total] = await Promise.all([
    Payment.find(filter)
      .populate({ path: 'bookingId', select: 'bookingNumber totalAmount paymentStatus' })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Payment.countDocuments(filter),
  ]);

  return {
    payments,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
  };
}

export async function getPaymentById({ paymentId, tenantId, callerUser, callerRole, membership }) {
  if (!isValidObjectId(paymentId)) throw new ApiError(400, 'Invalid payment ID format.');

  const payment = await Payment.findOne({ _id: paymentId, tenantId })
    .populate({ path: 'bookingId', select: 'bookingNumber totalAmount paymentStatus' })
    .lean();
  if (!payment) throw new ApiError(404, 'Payment not found.');

  await assertPropertyAccess({
    propertyId: payment.propertyId,
    tenantId,
    callerUser,
    callerRole,
    membership,
  });

  return { payment };
}

export async function listPaymentsByBooking({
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

  const payments = await Payment.find({ bookingId: booking._id }).sort({ createdAt: -1 }).lean();
  return { bookingId: booking._id, payments };
}

export async function refundPayment({
  paymentId,
  tenantId,
  amount,
  reason = '',
  callerUser,
  callerRole,
  membership,
}) {
  if (!isValidObjectId(paymentId)) throw new ApiError(400, 'Invalid payment ID format.');

  return withTransaction(async (session) => {
    const payment = await Payment.findOne({ _id: paymentId, tenantId }).session(session);
    if (!payment) throw new ApiError(404, 'Payment not found.');

    await assertPropertyAccess({
      propertyId: payment.propertyId,
      tenantId,
      callerUser,
      callerRole,
      membership,
    });

    if (
      payment.status !== PAYMENT_STATUS.SUCCESS &&
      payment.status !== PAYMENT_STATUS.PARTIALLY_REFUNDED
    ) {
      throw new ApiError(400, `Cannot refund a payment with status '${payment.status}'.`);
    }

    const refundableRemaining = Number((payment.amount - (payment.refundedAmount || 0)).toFixed(2));
    const refundAmount = amount !== undefined ? Number(amount) : refundableRemaining;

    if (!Number.isFinite(refundAmount) || refundAmount <= 0 || refundAmount > refundableRemaining) {
      throw new ApiError(
        400,
        `Refund amount must be between 0.01 and remaining refundable balance (${refundableRemaining}).`
      );
    }

    const adapterRefund = await paymentAdapter.refund({
      originalTransactionId: payment.transactionId,
      amount: refundAmount,
    });

    payment.refundedAmount = Number(((payment.refundedAmount || 0) + refundAmount).toFixed(2));
    payment.status =
      payment.refundedAmount >= payment.amount
        ? PAYMENT_STATUS.REFUNDED
        : PAYMENT_STATUS.PARTIALLY_REFUNDED;
    await payment.save(sessionOpts(session));

    // Append immutable refund transaction entry for audit/accounting completeness
    const [refundEntry] = await Payment.create(
      [
        {
          tenantId: payment.tenantId,
          propertyId: payment.propertyId,
          bookingId: payment.bookingId,
          amount: refundAmount,
          refundedAmount: 0,
          method: payment.method,
          status: PAYMENT_STATUS.REFUNDED,
          transactionId: adapterRefund.refundTransactionId,
          paymentType: PAYMENT_TYPES.REFUND,
          parentPaymentId: payment._id,
          gatewayProvider: payment.gatewayProvider,
          paidAt: new Date(),
          createdBy: callerUser._id,
        },
      ],
      sessionOpts(session)
    );

    await ensureAndRecalculateFolio(payment.bookingId, session);

    await recordAuditLog(
      {
        tenantId: payment.tenantId,
        propertyId: payment.propertyId,
        userId: callerUser._id,
        action: 'PAYMENT_REFUNDED',
        entityType: 'Payment',
        entityId: payment._id,
        metadata: {
          refundAmount,
          refundTransactionId: refundEntry.transactionId,
          reason,
        },
      },
      session
    );

    return { payment: payment.toJSON(), refundRecord: refundEntry.toJSON() };
  });
}
