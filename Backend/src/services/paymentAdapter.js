import crypto from 'node:crypto';
import { env } from '../config/env.js';
import { ApiError } from '../utils/apiError.js';
import { PAYMENT_METHODS, PAYMENT_STATUS } from '../utils/constants.js';

function normalizeWebhookEventType(rawType = '') {
  const normalized = String(rawType).trim().toUpperCase().replace(/\./g, '_');
  if (['PAYMENT_SUCCEEDED', 'PAYMENT_CAPTURED', 'PAYMENT_SUCCESS'].includes(normalized)) {
    return 'PAYMENT_SUCCEEDED';
  }
  if (['PAYMENT_FAILED', 'PAYMENT_DECLINED'].includes(normalized)) {
    return 'PAYMENT_FAILED';
  }
  if (['PAYMENT_REFUNDED', 'REFUND_PROCESSED', 'REFUND_SUCCEEDED'].includes(normalized)) {
    return 'PAYMENT_REFUNDED';
  }
  return normalized;
}

const configuredProvider = String(env.PAYMENT_PROVIDER || 'MOCK_GATEWAY').trim().toUpperCase();

/**
 * Payment Gateway Adapter.
 * Uses MOCK_GATEWAY for development/sandbox testing until live gateway provider credentials
 * and webhook secrets are configured in environment variables.
 */
export const paymentAdapter = {
  provider: configuredProvider,
  mode: configuredProvider === 'MOCK_GATEWAY' ? 'MOCK_DEVELOPMENT' : 'LIVE_GATEWAY',

  async charge({ amount, method, bookingNumber, simulateFailure = false }) {
    const suffix = crypto.randomBytes(4).toString('hex').toUpperCase();

    if (method === PAYMENT_METHODS.PAY_AT_HOTEL || method === PAYMENT_METHODS.CASH) {
      return {
        gatewayProvider: 'HOTEL_DESK',
        transactionId: `DESK-${bookingNumber}-${suffix}`,
        status: PAYMENT_STATUS.SUCCESS,
        paidAt: new Date(),
        failureReason: null,
        isSandbox: false,
      };
    }

    if (env.IS_PRODUCTION) {
      throw new ApiError(503, 'Online payments require a production payment gateway integration.');
    }

    if (simulateFailure) {
      return {
        gatewayProvider: configuredProvider,
        transactionId: `MOCK-FAIL-${suffix}`,
        status: PAYMENT_STATUS.FAILED,
        paidAt: null,
        failureReason: 'Payment authorization declined by mock gateway adapter',
        isSandbox: true,
      };
    }

    return {
      gatewayProvider: configuredProvider,
      transactionId: `MOCK-TXN-${suffix}`,
      status: PAYMENT_STATUS.SUCCESS,
      paidAt: new Date(),
      failureReason: null,
      isSandbox: configuredProvider === 'MOCK_GATEWAY',
    };
  },

  async refund({ originalTransactionId, amount }) {
    if (env.IS_PRODUCTION) {
      throw new ApiError(503, 'Refunds require a production payment gateway integration.');
    }

    const suffix = crypto.randomBytes(4).toString('hex').toUpperCase();
    return {
      success: true,
      refundTransactionId: `MOCK-REF-${suffix}`,
      originalTransactionId,
      refundedAmount: amount,
    };
  },

  /**
   * Verifies HMAC-SHA256 webhook signature using constant-time comparison.
   */
  verifyWebhookSignature({ rawBody, signature, secret }) {
    if (!secret || String(secret).trim() === '') {
      throw new ApiError(503, 'Payment webhook secret is not configured.');
    }

    if (!rawBody || !signature) {
      return false;
    }

    const cleanSignature = String(signature).trim().replace(/^sha256=/i, '');
    if (!/^[0-9a-f]+$/i.test(cleanSignature)) {
      return false;
    }

    const expectedHex = crypto
      .createHmac('sha256', secret)
      .update(Buffer.isBuffer(rawBody) ? rawBody : String(rawBody))
      .digest('hex');

    const sigBuf = Buffer.from(cleanSignature.toLowerCase(), 'hex');
    const expectedBuf = Buffer.from(expectedHex.toLowerCase(), 'hex');

    if (sigBuf.length !== expectedBuf.length) {
      return false;
    }

    return crypto.timingSafeEqual(sigBuf, expectedBuf);
  },

  parseWebhookEvent(payload = {}) {
    return {
      provider: String(payload.provider || 'CONFIGURED_GATEWAY').trim().toUpperCase(),
      eventId: payload.eventId ? String(payload.eventId).trim() : '',
      eventType: normalizeWebhookEventType(payload.eventType || payload.event || ''),
      transactionId: payload.transactionId ? String(payload.transactionId).trim() : '',
      originalTransactionId: payload.originalTransactionId
        ? String(payload.originalTransactionId).trim()
        : payload.transactionId
          ? String(payload.transactionId).trim()
          : '',
      refundTransactionId: payload.refundTransactionId
        ? String(payload.refundTransactionId).trim()
        : '',
      bookingId: payload.bookingId ? String(payload.bookingId).trim() : null,
      bookingNumber: payload.bookingNumber ? String(payload.bookingNumber).trim().toUpperCase() : null,
      amount: payload.amount !== undefined ? Number(payload.amount) : NaN,
      currency: payload.currency ? String(payload.currency).trim().toUpperCase() : '',
      method: payload.method ? String(payload.method).trim().toUpperCase() : PAYMENT_METHODS.UPI,
      reason: payload.reason ? String(payload.reason).trim() : null,
    };
  },
};
