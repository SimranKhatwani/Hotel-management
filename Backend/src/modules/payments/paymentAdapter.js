import crypto from 'node:crypto';
import { PAYMENT_METHODS, PAYMENT_STATUS } from '../../utils/constants.js';

/**
 * Development Payment Adapter.
 * Simulates gateway authorization & refunds until a live payment provider (e.g., Razorpay/Stripe)
 * is configured with real credentials and webhook secret verification.
 */
export const paymentAdapter = {
  mode: 'MOCK_DEVELOPMENT',

  async charge({ amount, method, bookingNumber, simulateFailure = false }) {
    const suffix = crypto.randomBytes(4).toString('hex').toUpperCase();

    if (method === PAYMENT_METHODS.PAY_AT_HOTEL) {
      return {
        gatewayProvider: 'HOTEL_DESK',
        transactionId: `DESK-${bookingNumber}-${suffix}`,
        status: PAYMENT_STATUS.SUCCESS,
        paidAt: new Date(),
        failureReason: null,
      };
    }

    if (simulateFailure) {
      return {
        gatewayProvider: 'MOCK_GATEWAY',
        transactionId: `MOCK-FAIL-${suffix}`,
        status: PAYMENT_STATUS.FAILED,
        paidAt: null,
        failureReason: 'Payment authorization declined by mock gateway adapter',
      };
    }

    return {
      gatewayProvider: 'MOCK_GATEWAY',
      transactionId: `MOCK-TXN-${suffix}`,
      status: PAYMENT_STATUS.SUCCESS,
      paidAt: new Date(),
      failureReason: null,
    };
  },

  async refund({ originalTransactionId, amount }) {
    const suffix = crypto.randomBytes(4).toString('hex').toUpperCase();
    return {
      success: true,
      refundTransactionId: `MOCK-REF-${suffix}`,
      originalTransactionId,
      refundedAmount: amount,
    };
  },
};
