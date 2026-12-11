import { Router } from 'express';
import { body } from 'express-validator';
import { authenticateUser } from '../middleware/authenticate.js';
import { authorizePermission } from '../middleware/authorize.js';
import { resolveTenant, validateTenantOwnership } from '../middleware/resolveTenant.js';
import { validateRequest } from '../middleware/validateRequest.js';
import { ACCOUNT_TYPES, PAYMENT_METHODS, PAYMENT_TYPES } from '../utils/constants.js';
import * as paymentController from '../controllers/payment.controller.js';

const router = Router();

const createPaymentValidation = [
  body('bookingId').notEmpty().withMessage('bookingId is required'),
  body('amount').isFloat({ gt: 0 }).withMessage('amount must be greater than 0'),
  body('method')
    .isIn(Object.values(PAYMENT_METHODS))
    .withMessage(`method must be one of: ${Object.values(PAYMENT_METHODS).join(', ')}`),
  body('paymentType')
    .optional()
    .isIn(Object.values(PAYMENT_TYPES))
    .withMessage(`paymentType must be one of: ${Object.values(PAYMENT_TYPES).join(', ')}`),
];

const refundValidation = [
  body('amount').optional().isFloat({ gt: 0 }),
  body('reason').optional().isString(),
];

const cancelRefundValidation = [
  body('reason').optional().isString(),
];

// Signed payment gateway webhook (verified cryptographically before processing; no JWT auth)
router.post('/webhook', paymentController.handleWebhook);

router.use(authenticateUser, resolveTenant);

// Allow both authorized staff and authenticated customers (owning the booking) to initiate payment
router.post(
  '/',
  (req, res, next) => {
    if (req.user.accountType === ACCOUNT_TYPES.CUSTOMER) {
      return next();
    }
    return validateTenantOwnership(req, res, (err) => {
      if (err) return next(err);
      return authorizePermission('payment.create')(req, res, next);
    });
  },
  createPaymentValidation,
  validateRequest,
  paymentController.createPayment
);

router.use(validateTenantOwnership);

router.get('/', authorizePermission('payment.view'), paymentController.getPayments);
router.get('/:id', authorizePermission('payment.view'), paymentController.getPayment);
router.post(
  '/:id/refund',
  authorizePermission('payment.refund'),
  refundValidation,
  validateRequest,
  paymentController.refundPayment
);
router.post(
  '/:id/cancel-refund',
  authorizePermission('payment.refund'),
  cancelRefundValidation,
  validateRequest,
  paymentController.cancelRefund
);

export default router;
