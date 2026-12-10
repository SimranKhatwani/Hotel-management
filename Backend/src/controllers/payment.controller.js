import { sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import * as paymentService from '../services/payment.service.js';

export const createPayment = asyncHandler(async (req, res) => {
  const result = await paymentService.recordOrProcessPayment({
    tenantId: req.tenant?._id || null,
    payload: req.body,
    callerUser: req.user,
    callerRole: req.role,
    membership: req.membership,
  });

  const statusCode = result.payment.status === 'FAILED' ? 402 : 201;
  return sendSuccess(res, {
    statusCode,
    message:
      result.payment.status === 'FAILED'
        ? 'Payment authorization failed'
        : 'Payment processed successfully',
    data: result,
  });
});

export const getPayments = asyncHandler(async (req, res) => {
  const result = await paymentService.listPayments({
    tenantId: req.tenant._id,
    callerUser: req.user,
    callerRole: req.role,
    membership: req.membership,
    query: req.query,
  });
  return sendSuccess(res, { statusCode: 200, message: 'Payments fetched successfully', data: result });
});

export const getPayment = asyncHandler(async (req, res) => {
  const result = await paymentService.getPaymentById({
    paymentId: req.params.id,
    tenantId: req.tenant._id,
    callerUser: req.user,
    callerRole: req.role,
    membership: req.membership,
  });
  return sendSuccess(res, { statusCode: 200, message: 'Payment fetched successfully', data: result });
});

export const getPaymentsByBooking = asyncHandler(async (req, res) => {
  const result = await paymentService.listPaymentsByBooking({
    bookingId: req.params.bookingId,
    tenantId: req.tenant?._id || null,
    callerUser: req.user,
    callerRole: req.role,
    membership: req.membership,
  });
  return sendSuccess(res, { statusCode: 200, message: 'Booking payments fetched successfully', data: result });
});

export const refundPayment = asyncHandler(async (req, res) => {
  const result = await paymentService.refundPayment({
    paymentId: req.params.id,
    tenantId: req.tenant._id,
    amount: req.body.amount,
    reason: req.body.reason,
    callerUser: req.user,
    callerRole: req.role,
    membership: req.membership,
  });
  return sendSuccess(res, { statusCode: 200, message: 'Payment refunded successfully', data: result });
});

export const cancelRefund = asyncHandler(async (req, res) => {
  const result = await paymentService.cancelRefund({
    paymentId: req.params.id,
    tenantId: req.tenant._id,
    reason: req.body.reason,
    callerUser: req.user,
    callerRole: req.role,
    membership: req.membership,
  });
  return sendSuccess(res, { statusCode: 200, message: 'Refund cancelled successfully', data: result });
});

export const handleWebhook = asyncHandler(async (req, res) => {
  const result = await paymentService.processPaymentWebhook({
    rawBody: req.rawBody || JSON.stringify(req.body || {}),
    headers: req.headers,
    body: req.body,
  });

  return sendSuccess(res, {
    statusCode: 200,
    message: result.duplicate
      ? 'Duplicate webhook event ignored cleanly'
      : 'Payment webhook processed successfully',
    data: result,
  });
});
