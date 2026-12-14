/**
 * Payment & Webhook Service.
 * Enforces caller authorization (blocking staff-only CASH and failure injection from customers),
 * caps charges at `folio.balanceDue`, processes gateway/desk payments and refunds inside transactions,
 * recalculates folio/booking statuses, and emits scoped Socket.IO updates.
 */
import { env } from '../config/env.js';
import { writeStructuredLog } from '../middleware/requestLogger.js';
import { Booking, Guest, Payment, PaymentWebhookEvent } from '../models/index.js';
import { ApiError } from '../utils/apiError.js';
import {
  ACCOUNT_TYPES,
  BOOKING_STATUS,
  PAYMENT_METHODS,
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
import { recordAuditLog } from './audit.service.js';
import { ensureAndRecalculateFolio, round2 } from './folio.service.js';
import { emitToProperty, emitToUser } from '../realtime/socket.js';
import { createNotification, notifyCustomerAndBroadcast } from './notification.service.js';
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

    let amount = Number(payload.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      throw new ApiError(400, 'Payment amount must be greater than zero.');
    }

    const method = payload.method.toUpperCase();
    if (isCustomer && method === PAYMENT_METHODS.CASH) {
      throw new ApiError(403, 'Desk cash payments can only be recorded by authorized hotel staff.');
    }

    const { folio: currentFolio } = await ensureAndRecalculateFolio(booking._id, session);
    if (currentFolio.balanceDue <= 0) {
      throw new ApiError(400, 'This booking folio is already paid in full.');
    }
    const overage = round2(amount) - round2(currentFolio.balanceDue);
    if (overage > 1) {
      throw new ApiError(
        400,
        `Payment amount (${amount}) exceeds remaining balance due (${currentFolio.balanceDue}).`
      );
    }
    if (overage > 0) {
      amount = round2(currentFolio.balanceDue);
    }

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
            notes: payload.notes ? String(payload.notes).trim() : 'Pay at Hotel (Pending desk settlement)',
            createdBy: callerUser._id,
          },
        ],
        sessionOpts(session)
      );

      emitToProperty(
        { tenantId: booking.tenantId, propertyId: booking.propertyId },
        'payment:updated',
        { bookingId: booking._id, paymentId: pendingPayment._id, status: pendingPayment.status }
      );
      if (booking.customerUserId) {
        emitToUser(booking.customerUserId, 'payment:updated', {
          bookingId: booking._id,
          paymentId: pendingPayment._id,
          status: pendingPayment.status,
        });
      }

      return { payment: pendingPayment.toJSON(), booking: booking.toJSON() };
    }

    // Never trust frontend status='SUCCESS'; always execute through paymentAdapter.
    // Customers cannot inject simulateFailure flags to alter gateway behavior.
    const adapterOutcome = await paymentAdapter.charge({
      amount,
      method,
      bookingNumber: booking.bookingNumber,
      simulateFailure: !isCustomer && Boolean(payload.simulateFailure),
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
          notes: payload.notes ? String(payload.notes).trim() : '',
          paidAt: adapterOutcome.paidAt,
          createdBy: callerUser._id,
        },
      ],
      sessionOpts(session)
    );

    if (payment.status === PAYMENT_STATUS.SUCCESS) {
      await Payment.updateMany(
        {
          bookingId: booking._id,
          _id: { $ne: payment._id },
          status: PAYMENT_STATUS.PENDING,
          method: PAYMENT_METHODS.PAY_AT_HOTEL,
        },
        { $set: { status: PAYMENT_STATUS.CANCELLED } },
        sessionOpts(session)
      );
      await ensureAndRecalculateFolio(booking._id, session);
      const refreshedBooking = await Booking.findById(booking._id).session(session);

      const guest = booking.guestId
        ? await Guest.findById(booking.guestId).select('email phone name').session(session).lean()
        : null;

      await createNotification(
        {
          tenantId: booking.tenantId,
          propertyId: booking.propertyId,
          eventType: 'PAYMENT_CONFIRMED',
          title: `Payment Received (${booking.bookingNumber})`,
          message: `Payment of ${amount} via ${method} succeeded (${payment.transactionId}).`,
          entityType: 'Payment',
          entityId: payment._id,
          idempotencyKey: `payment:${payment._id}:confirmed`,
          recipientEmail: guest?.email || null,
          recipientPhone: guest?.phone || null,
          templateData: {
            bookingNumber: booking.bookingNumber,
            amount,
            transactionId: payment.transactionId,
          },
        },
        session
      );

      await notifyCustomerAndBroadcast({
        tenantId: booking.tenantId,
        propertyId: booking.propertyId,
        booking: refreshedBooking || booking,
        guestId: booking.guestId,
        email: guest?.email || null,
        eventType: 'PAYMENT_CONFIRMED',
        title: `Payment Confirmed (${booking.bookingNumber})`,
        message: `Payment of INR ${amount} via ${method} has been recorded for your booking ${booking.bookingNumber}.`,
        entityType: 'Payment',
        entityId: payment._id,
        idempotencyKey: `customer:payment:${payment._id}:confirmed`,
        socketEvent: 'booking:updated',
        socketPayload: {
          bookingId: booking._id,
          paymentStatus: refreshedBooking?.paymentStatus || booking.paymentStatus,
        },
        session,
      });

      emitToProperty(
        { tenantId: booking.tenantId, propertyId: booking.propertyId },
        'payment:updated',
        { bookingId: booking._id, paymentId: payment._id, status: payment.status }
      );
      emitToProperty(
        { tenantId: booking.tenantId, propertyId: booking.propertyId },
        'folio:updated',
        { bookingId: booking._id }
      );
      if (booking.customerUserId) {
        emitToUser(booking.customerUserId, 'payment:updated', {
          bookingId: booking._id,
          paymentId: payment._id,
          status: payment.status,
        });
        emitToUser(booking.customerUserId, 'folio:updated', { bookingId: booking._id });
      }
    } else {
      emitToProperty(
        { tenantId: booking.tenantId, propertyId: booking.propertyId },
        'payment:updated',
        { bookingId: booking._id, paymentId: payment._id, status: payment.status }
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
      .populate({
        path: 'bookingId',
        select: 'bookingNumber totalAmount taxAmount subtotal paymentStatus guestId',
        populate: { path: 'guestId', select: 'name email phone' },
      })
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
    .populate({
      path: 'bookingId',
      select: 'bookingNumber totalAmount taxAmount subtotal paymentStatus guestId',
      populate: { path: 'guestId', select: 'name email phone' },
    })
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

    const refundedBooking = await Booking.findById(payment.bookingId).session(session);
    if (refundedBooking) {
      await notifyCustomerAndBroadcast({
        tenantId: payment.tenantId,
        propertyId: payment.propertyId,
        booking: refundedBooking,
        guestId: refundedBooking.guestId,
        eventType: 'PAYMENT_REFUNDED',
        title: `Refund Processed (${refundedBooking.bookingNumber})`,
        message: `A refund of INR ${refundAmount} has been issued for booking ${refundedBooking.bookingNumber}.`,
        entityType: 'Payment',
        entityId: refundEntry._id,
        idempotencyKey: `customer:refund:${refundEntry._id}`,
        socketEvent: 'booking:updated',
        socketPayload: { bookingId: refundedBooking._id, paymentStatus: refundedBooking.paymentStatus },
        session,
      });
      emitToProperty(
        { tenantId: payment.tenantId, propertyId: payment.propertyId },
        'payment:updated',
        { bookingId: refundedBooking._id, paymentId: payment._id, status: payment.status }
      );
      emitToProperty(
        { tenantId: payment.tenantId, propertyId: payment.propertyId },
        'folio:updated',
        { bookingId: refundedBooking._id }
      );
      if (refundedBooking.customerUserId) {
        emitToUser(refundedBooking.customerUserId, 'payment:updated', {
          bookingId: refundedBooking._id,
          paymentId: payment._id,
          status: payment.status,
        });
      }
    }

    return { payment: payment.toJSON(), refundRecord: refundEntry.toJSON() };
  });
}

export async function cancelRefund({
  paymentId,
  tenantId,
  reason = '',
  callerUser,
  callerRole,
  membership,
}) {
  if (!isValidObjectId(paymentId)) throw new ApiError(400, 'Invalid payment ID format.');

  return withTransaction(async (session) => {
    let targetPayment = await Payment.findOne({ _id: paymentId, tenantId }).session(session);
    if (!targetPayment) throw new ApiError(404, 'Payment not found.');

    if (targetPayment.paymentType === PAYMENT_TYPES.REFUND && targetPayment.parentPaymentId) {
      const parent = await Payment.findOne({ _id: targetPayment.parentPaymentId, tenantId }).session(session);
      if (parent) {
        targetPayment = parent;
      }
    }

    await assertPropertyAccess({
      propertyId: targetPayment.propertyId,
      tenantId,
      callerUser,
      callerRole,
      membership,
    });

    if (
      targetPayment.status !== PAYMENT_STATUS.REFUNDED &&
      targetPayment.status !== PAYMENT_STATUS.PARTIALLY_REFUNDED
    ) {
      throw new ApiError(
        400,
        `Cannot cancel refund for a payment with status '${targetPayment.status}'.`
      );
    }

    const cancelledAmount = Number(targetPayment.refundedAmount || targetPayment.amount || 0);
    const activeChildRefunds = await Payment.find({
      parentPaymentId: targetPayment._id,
      paymentType: PAYMENT_TYPES.REFUND,
      status: { $ne: PAYMENT_STATUS.CANCELLED },
    }).session(session);

    for (const childRefund of activeChildRefunds) {
      childRefund.status = PAYMENT_STATUS.CANCELLED;
      if (reason) {
        childRefund.notes = `Refund cancelled: ${reason}`;
      }
      await childRefund.save(sessionOpts(session));
    }

    targetPayment.refundedAmount = 0;
    targetPayment.status = PAYMENT_STATUS.SUCCESS;
    if (reason) {
      targetPayment.notes = targetPayment.notes
        ? `${targetPayment.notes} | Refund cancelled: ${reason}`
        : `Refund cancelled: ${reason}`;
    }
    await targetPayment.save(sessionOpts(session));

    await ensureAndRecalculateFolio(targetPayment.bookingId, session);

    await recordAuditLog(
      {
        tenantId: targetPayment.tenantId,
        propertyId: targetPayment.propertyId,
        userId: callerUser._id,
        action: 'PAYMENT_REFUND_CANCELLED',
        entityType: 'Payment',
        entityId: targetPayment._id,
        metadata: {
          cancelledAmount,
          cancelledRefundIds: activeChildRefunds.map((entry) => entry._id),
          reason,
        },
      },
      session
    );

    const updatedBooking = await Booking.findById(targetPayment.bookingId).session(session);
    if (updatedBooking) {
      const cancelSeqKey = activeChildRefunds.map((entry) => entry._id.toString()).sort().join(',') || 'none';
      await notifyCustomerAndBroadcast({
        tenantId: targetPayment.tenantId,
        propertyId: targetPayment.propertyId,
        booking: updatedBooking,
        guestId: updatedBooking.guestId,
        eventType: 'PAYMENT_REFUND_CANCELLED',
        title: `Refund Cancelled (${updatedBooking.bookingNumber})`,
        message: `The refund of INR ${cancelledAmount} for booking ${updatedBooking.bookingNumber} has been cancelled and the payment status restored.${reason ? ` Note: ${reason}` : ''}`,
        entityType: 'Payment',
        entityId: targetPayment._id,
        idempotencyKey: `customer:refund-cancel:${targetPayment._id}:${cancelSeqKey}`,
        socketEvent: 'booking:updated',
        socketPayload: { bookingId: updatedBooking._id, paymentStatus: updatedBooking.paymentStatus },
        session,
      });
      emitToProperty(
        { tenantId: targetPayment.tenantId, propertyId: targetPayment.propertyId },
        'payment:updated',
        { bookingId: updatedBooking._id, paymentId: targetPayment._id, status: targetPayment.status }
      );
      emitToProperty(
        { tenantId: targetPayment.tenantId, propertyId: targetPayment.propertyId },
        'folio:updated',
        { bookingId: updatedBooking._id }
      );
      if (updatedBooking.customerUserId) {
        emitToUser(updatedBooking.customerUserId, 'payment:updated', {
          bookingId: updatedBooking._id,
          paymentId: targetPayment._id,
          status: targetPayment.status,
        });
      }
    }

    return { payment: targetPayment.toJSON(), cancelledRefundCount: activeChildRefunds.length };
  });
}

export async function processPaymentWebhook({ rawBody, headers = {}, body = {} }) {
  const secret = process.env.PAYMENT_WEBHOOK_SECRET?.trim() || env.PAYMENT_WEBHOOK_SECRET;
  const signature =
    headers['x-webhook-signature'] ||
    headers['x-razorpay-signature'] ||
    headers['stripe-signature'] ||
    '';

  const signatureValid = paymentAdapter.verifyWebhookSignature({ rawBody, signature, secret });
  if (!signatureValid) {
    writeStructuredLog('warn', {
      type: 'payment_webhook',
      processingStatus: 'REJECTED_INVALID_SIGNATURE',
    });
    throw new ApiError(401, 'Invalid payment webhook signature.');
  }

  const parsed = paymentAdapter.parseWebhookEvent(body);
  if (!parsed.eventId) {
    throw new ApiError(400, 'Webhook eventId is required.');
  }
  if (!['PAYMENT_SUCCEEDED', 'PAYMENT_FAILED', 'PAYMENT_REFUNDED'].includes(parsed.eventType)) {
    throw new ApiError(400, `Unsupported webhook eventType '${parsed.eventType}'.`);
  }
  if (!parsed.transactionId) {
    throw new ApiError(400, 'Webhook transactionId is required.');
  }
  if (!Number.isFinite(parsed.amount) || parsed.amount <= 0) {
    throw new ApiError(400, 'Webhook amount must be a positive number.');
  }
  if (!parsed.currency) {
    throw new ApiError(400, 'Webhook currency is required.');
  }
  if (!parsed.bookingId && !parsed.bookingNumber) {
    throw new ApiError(400, 'Webhook must reference bookingId or bookingNumber.');
  }

  // Fast idempotency check for already-processed duplicate deliveries
  const existingEvent = await PaymentWebhookEvent.findOne({
    provider: parsed.provider,
    eventId: parsed.eventId,
  }).lean();

  if (existingEvent && existingEvent.processingStatus === 'PROCESSED') {
    writeStructuredLog('info', {
      type: 'payment_webhook',
      eventId: parsed.eventId,
      provider: parsed.provider,
      processingStatus: 'DUPLICATE_IGNORED',
    });
    return {
      duplicate: true,
      processed: false,
      eventId: parsed.eventId,
      eventType: parsed.eventType,
    };
  }

  try {
    return await withTransaction(async (session) => {
      let booking = null;
      if (parsed.bookingId) {
        if (!isValidObjectId(parsed.bookingId)) {
          throw new ApiError(400, 'Invalid bookingId in webhook payload.');
        }
        booking = await Booking.findById(parsed.bookingId).session(session);
      } else if (parsed.bookingNumber) {
        booking = await Booking.findOne({ bookingNumber: parsed.bookingNumber }).session(session);
      }

      if (!booking) {
        throw new ApiError(404, 'Referenced booking not found.');
      }

      const expectedCurrency = (booking.currency || env.PAYMENT_CURRENCY || 'INR').toUpperCase();
      if (parsed.currency !== expectedCurrency) {
        throw new ApiError(
          400,
          `Currency mismatch: expected '${expectedCurrency}', got '${parsed.currency}'.`
        );
      }

      const amount = round2(parsed.amount);
      let affectedPayment = null;

      if (parsed.eventType === 'PAYMENT_SUCCEEDED') {
        if (booking.bookingStatus === BOOKING_STATUS.CANCELLED) {
          throw new ApiError(400, 'Cannot capture payment for a cancelled booking.');
        }
        if (!Object.values(PAYMENT_METHODS).includes(parsed.method)) {
          throw new ApiError(400, `Unsupported payment method '${parsed.method}'.`);
        }

        const existingByTxn = await Payment.findOne({
          transactionId: parsed.transactionId,
        }).session(session);

        if (existingByTxn) {
          if (existingByTxn.bookingId.toString() !== booking._id.toString()) {
            throw new ApiError(400, 'Payment transaction does not belong to the specified booking.');
          }
          if (round2(existingByTxn.amount) !== amount) {
            throw new ApiError(400, 'Webhook payment amount does not match recorded payment amount.');
          }
          if (existingByTxn.status !== PAYMENT_STATUS.SUCCESS) {
            existingByTxn.status = PAYMENT_STATUS.SUCCESS;
            existingByTxn.paidAt = new Date();
            existingByTxn.webhookEventId = parsed.eventId;
            existingByTxn.gatewayProvider = parsed.provider;
            await existingByTxn.save(sessionOpts(session));
          }
          affectedPayment = existingByTxn;
        } else {
          const { folio } = await ensureAndRecalculateFolio(booking._id, session);
          const maxPayable = round2(
            folio.balanceDue > 0 ? folio.balanceDue : booking.totalAmount
          );
          if (amount > maxPayable) {
            throw new ApiError(
              400,
              `Webhook payment amount (${amount}) exceeds remaining booking balance (${maxPayable}).`
            );
          }

          const [createdPayment] = await Payment.create(
            [
              {
                tenantId: booking.tenantId,
                propertyId: booking.propertyId,
                bookingId: booking._id,
                amount,
                currency: expectedCurrency,
                method: parsed.method,
                status: PAYMENT_STATUS.SUCCESS,
                transactionId: parsed.transactionId,
                paymentType: PAYMENT_TYPES.FULL,
                gatewayProvider: parsed.provider,
                webhookEventId: parsed.eventId,
                paidAt: new Date(),
              },
            ],
            sessionOpts(session)
          );
          affectedPayment = createdPayment;
        }

        await ensureAndRecalculateFolio(booking._id, session);
        const refundedWebhookBooking = await Booking.findById(booking._id).session(session);
        emitToProperty(
          { tenantId: booking.tenantId, propertyId: booking.propertyId },
          'payment:updated',
          { bookingId: booking._id, paymentId: targetPayment._id, status: targetPayment.status }
        );
        emitToProperty(
          { tenantId: booking.tenantId, propertyId: booking.propertyId },
          'booking:updated',
          { bookingId: booking._id, paymentStatus: refundedWebhookBooking?.paymentStatus || booking.paymentStatus }
        );
        emitToProperty(
          { tenantId: booking.tenantId, propertyId: booking.propertyId },
          'folio:updated',
          { bookingId: booking._id }
        );
        if (booking.customerUserId) {
          emitToUser(booking.customerUserId, 'booking:updated', {
            bookingId: booking._id,
            paymentStatus: refundedWebhookBooking?.paymentStatus || booking.paymentStatus,
          });
        }

        const guest = booking.guestId
          ? await Guest.findById(booking.guestId).select('email phone name').session(session).lean()
          : null;

        await createNotification(
          {
            tenantId: booking.tenantId,
            propertyId: booking.propertyId,
            eventType: 'PAYMENT_CONFIRMED',
            title: `Payment Received (${booking.bookingNumber})`,
            message: `Online payment of ${amount} ${expectedCurrency} confirmed (${parsed.transactionId}).`,
            entityType: 'Payment',
            entityId: affectedPayment._id,
            idempotencyKey: `payment:${affectedPayment._id}:confirmed`,
            recipientEmail: guest?.email || null,
            recipientPhone: guest?.phone || null,
            templateData: {
              bookingNumber: booking.bookingNumber,
              amount,
              transactionId: parsed.transactionId,
            },
          },
          session
        );

        const refreshedWebhookBooking = await Booking.findById(booking._id).session(session);
        await notifyCustomerAndBroadcast({
          tenantId: booking.tenantId,
          propertyId: booking.propertyId,
          booking: refreshedWebhookBooking || booking,
          guestId: booking.guestId,
          email: guest?.email || null,
          eventType: 'PAYMENT_CONFIRMED',
          title: `Payment Received (${booking.bookingNumber})`,
          message: `Your payment of ${amount} ${expectedCurrency} is confirmed for booking ${booking.bookingNumber}.`,
          entityType: 'Payment',
          entityId: affectedPayment._id,
          idempotencyKey: `customer:payment:${affectedPayment._id}:confirmed`,
          socketEvent: 'booking:updated',
          socketPayload: {
            bookingId: booking._id,
            paymentStatus: refreshedWebhookBooking?.paymentStatus || booking.paymentStatus,
          },
          session,
        });
        emitToProperty(
          { tenantId: booking.tenantId, propertyId: booking.propertyId },
          'payment:updated',
          { bookingId: booking._id, paymentId: affectedPayment._id, status: affectedPayment.status }
        );
        emitToProperty(
          { tenantId: booking.tenantId, propertyId: booking.propertyId },
          'folio:updated',
          { bookingId: booking._id }
        );

        await recordAuditLog(
          {
            tenantId: booking.tenantId,
            propertyId: booking.propertyId,
            action: 'PAYMENT_WEBHOOK_SUCCEEDED',
            entityType: 'Payment',
            entityId: affectedPayment._id,
            metadata: {
              eventId: parsed.eventId,
              provider: parsed.provider,
              bookingId: booking._id,
              amount,
              currency: expectedCurrency,
              transactionId: parsed.transactionId,
            },
          },
          session
        );
      } else if (parsed.eventType === 'PAYMENT_FAILED') {
        if (!Object.values(PAYMENT_METHODS).includes(parsed.method)) {
          throw new ApiError(400, `Unsupported payment method '${parsed.method}'.`);
        }

        const existingByTxn = await Payment.findOne({
          transactionId: parsed.transactionId,
        }).session(session);

        if (existingByTxn) {
          if (existingByTxn.bookingId.toString() !== booking._id.toString()) {
            throw new ApiError(400, 'Payment transaction does not belong to the specified booking.');
          }
          if (existingByTxn.status === PAYMENT_STATUS.SUCCESS) {
            throw new ApiError(409, 'Cannot mark an already succeeded payment as FAILED.');
          }
          if (round2(existingByTxn.amount) !== amount) {
            throw new ApiError(400, 'Webhook payment amount does not match pending payment amount.');
          }
          existingByTxn.status = PAYMENT_STATUS.FAILED;
          existingByTxn.failureReason = parsed.reason || 'Payment failed via gateway webhook';
          existingByTxn.webhookEventId = parsed.eventId;
          await existingByTxn.save(sessionOpts(session));
          affectedPayment = existingByTxn;
        } else {
          const [failedPayment] = await Payment.create(
            [
              {
                tenantId: booking.tenantId,
                propertyId: booking.propertyId,
                bookingId: booking._id,
                amount,
                currency: expectedCurrency,
                method: parsed.method,
                status: PAYMENT_STATUS.FAILED,
                transactionId: parsed.transactionId,
                paymentType: PAYMENT_TYPES.FULL,
                gatewayProvider: parsed.provider,
                webhookEventId: parsed.eventId,
                failureReason: parsed.reason || 'Payment failed via gateway webhook',
              },
            ],
            sessionOpts(session)
          );
          affectedPayment = failedPayment;
        }

        await recordAuditLog(
          {
            tenantId: booking.tenantId,
            propertyId: booking.propertyId,
            action: 'PAYMENT_WEBHOOK_FAILED',
            entityType: 'Payment',
            entityId: affectedPayment._id,
            metadata: {
              eventId: parsed.eventId,
              provider: parsed.provider,
              bookingId: booking._id,
              amount,
              transactionId: parsed.transactionId,
            },
          },
          session
        );
        emitToProperty(
          { tenantId: booking.tenantId, propertyId: booking.propertyId },
          'payment:updated',
          { bookingId: booking._id, paymentId: affectedPayment._id, status: PAYMENT_STATUS.FAILED }
        );
      } else if (parsed.eventType === 'PAYMENT_REFUNDED') {
        const targetPayment = await Payment.findOne({
          bookingId: booking._id,
          transactionId: parsed.originalTransactionId,
          paymentType: { $ne: PAYMENT_TYPES.REFUND },
        }).session(session);

        if (!targetPayment) {
          throw new ApiError(404, 'Original succeeded payment transaction not found for this booking.');
        }
        if (
          ![PAYMENT_STATUS.SUCCESS, PAYMENT_STATUS.PARTIALLY_REFUNDED].includes(
            targetPayment.status
          )
        ) {
          throw new ApiError(
            400,
            `Cannot apply refund webhook to payment with status '${targetPayment.status}'.`
          );
        }

        const remainingRefundable = round2(
          targetPayment.amount - (targetPayment.refundedAmount || 0)
        );
        if (amount > remainingRefundable) {
          throw new ApiError(
            400,
            `Webhook refund amount (${amount}) exceeds remaining refundable amount (${remainingRefundable}).`
          );
        }

        targetPayment.refundedAmount = round2((targetPayment.refundedAmount || 0) + amount);
        targetPayment.status =
          targetPayment.refundedAmount >= targetPayment.amount
            ? PAYMENT_STATUS.REFUNDED
            : PAYMENT_STATUS.PARTIALLY_REFUNDED;
        await targetPayment.save(sessionOpts(session));

        const refundTxnId = parsed.refundTransactionId || `WH-REF-${parsed.eventId}`;
        const [refundRecord] = await Payment.create(
          [
            {
              tenantId: booking.tenantId,
              propertyId: booking.propertyId,
              bookingId: booking._id,
              amount,
              currency: expectedCurrency,
              method: targetPayment.method,
              status: PAYMENT_STATUS.REFUNDED,
              transactionId: refundTxnId,
              paymentType: PAYMENT_TYPES.REFUND,
              parentPaymentId: targetPayment._id,
              gatewayProvider: parsed.provider,
              webhookEventId: parsed.eventId,
              paidAt: new Date(),
            },
          ],
          sessionOpts(session)
        );
        affectedPayment = targetPayment;

        await ensureAndRecalculateFolio(booking._id, session);
        const refundedWebhookBooking = await Booking.findById(booking._id).session(session);
        emitToProperty(
          { tenantId: booking.tenantId, propertyId: booking.propertyId },
          'payment:updated',
          { bookingId: booking._id, paymentId: targetPayment._id, status: targetPayment.status }
        );
        emitToProperty(
          { tenantId: booking.tenantId, propertyId: booking.propertyId },
          'booking:updated',
          { bookingId: booking._id, paymentStatus: refundedWebhookBooking?.paymentStatus || booking.paymentStatus }
        );
        emitToProperty(
          { tenantId: booking.tenantId, propertyId: booking.propertyId },
          'folio:updated',
          { bookingId: booking._id }
        );
        if (booking.customerUserId) {
          emitToUser(booking.customerUserId, 'booking:updated', {
            bookingId: booking._id,
            paymentStatus: refundedWebhookBooking?.paymentStatus || booking.paymentStatus,
          });
        }

        await recordAuditLog(
          {
            tenantId: booking.tenantId,
            propertyId: booking.propertyId,
            action: 'PAYMENT_WEBHOOK_REFUNDED',
            entityType: 'Payment',
            entityId: targetPayment._id,
            metadata: {
              eventId: parsed.eventId,
              provider: parsed.provider,
              bookingId: booking._id,
              refundAmount: amount,
              refundTransactionId: refundRecord.transactionId,
            },
          },
          session
        );
      }

      await PaymentWebhookEvent.create(
        [
          {
            provider: parsed.provider,
            eventId: parsed.eventId,
            eventType: parsed.eventType,
            transactionId: parsed.transactionId,
            bookingId: booking._id,
            paymentId: affectedPayment?._id || null,
            amount,
            currency: expectedCurrency,
            signatureValid: true,
            processingStatus: 'PROCESSED',
            processedAt: new Date(),
          },
        ],
        sessionOpts(session)
      );

      writeStructuredLog('info', {
        type: 'payment_webhook',
        eventId: parsed.eventId,
        eventType: parsed.eventType,
        provider: parsed.provider,
        bookingId: booking._id.toString(),
        paymentId: affectedPayment?._id?.toString() || null,
        processingStatus: 'PROCESSED',
      });

      const updatedBooking = await Booking.findById(booking._id).session(session).lean();
      return {
        duplicate: false,
        processed: true,
        eventId: parsed.eventId,
        eventType: parsed.eventType,
        payment: affectedPayment ? affectedPayment.toJSON() : null,
        booking: updatedBooking,
      };
    });
  } catch (err) {
    if (err?.code === 11000) {
      return {
        duplicate: true,
        processed: false,
        eventId: parsed.eventId,
        eventType: parsed.eventType,
      };
    }
    throw err;
  }
}
