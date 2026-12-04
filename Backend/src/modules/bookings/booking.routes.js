import { Router } from 'express';
import { body } from 'express-validator';
import { authenticateUser } from '../../middleware/authenticate.js';
import { authorizePermission } from '../../middleware/authorize.js';
import { resolveBranch, validateBranchAccess } from '../../middleware/resolveBranch.js';
import { resolveTenant, validateTenantOwnership } from '../../middleware/resolveTenant.js';
import { validateRequest } from '../../middleware/validateRequest.js';
import { BOOKING_SOURCES, BOOKING_STATUS } from '../../utils/constants.js';
import * as folioController from '../folios/folio.controller.js';
import * as invoiceController from '../invoices/invoice.controller.js';
import * as paymentController from '../payments/payment.controller.js';
import * as bookingController from './booking.controller.js';

const router = Router();

const createBookingValidation = [
  body('checkIn').isISO8601().withMessage('checkIn must be a valid ISO date'),
  body('checkOut').isISO8601().withMessage('checkOut must be a valid ISO date'),
  body('adults').optional().isInt({ min: 1 }),
  body('children').optional().isInt({ min: 0 }),
  body('source').optional().isIn(Object.values(BOOKING_SOURCES)),
  body('couponCode').optional({ nullable: true, checkFalsy: true }).trim(),
];

const updateBookingValidation = [
  body('checkIn').optional().isISO8601().withMessage('checkIn must be a valid ISO date'),
  body('checkOut').optional().isISO8601().withMessage('checkOut must be a valid ISO date'),
  body('adults').optional().isInt({ min: 1 }),
  body('children').optional().isInt({ min: 0 }),
  body('roomIds').optional().isArray({ min: 1 }),
];

const statusValidation = [
  body('status').notEmpty().isIn(Object.values(BOOKING_STATUS)),
];

router.use(authenticateUser, resolveTenant, validateTenantOwnership);

router.get(
  '/availability',
  resolveBranch,
  validateBranchAccess,
  authorizePermission('booking.view'),
  bookingController.checkAvailability
);
router.get('/calendar', authorizePermission('booking.view'), bookingController.getBookingsCalendar);

router.post(
  '/',
  resolveBranch,
  validateBranchAccess,
  authorizePermission('booking.create'),
  createBookingValidation,
  validateRequest,
  bookingController.createBooking
);

router.get('/', authorizePermission('booking.view'), bookingController.getBookings);
router.get('/:id', authorizePermission('booking.view'), bookingController.getBooking);
router.put(
  '/:id',
  authorizePermission('booking.update'),
  updateBookingValidation,
  validateRequest,
  bookingController.updateBooking
);
router.patch(
  '/:id/status',
  authorizePermission('booking.update'),
  statusValidation,
  validateRequest,
  bookingController.updateBookingStatus
);
router.post('/:id/cancel', authorizePermission('booking.cancel'), bookingController.cancelBooking);
router.get('/:id/rooms', authorizePermission('booking.view'), bookingController.getBookingRooms);
router.get('/:bookingId/payments', authorizePermission('payment.view'), paymentController.getPaymentsByBooking);
router.get('/:bookingId/invoice', authorizePermission('invoice.view'), invoiceController.getInvoiceByBooking);
router.get('/:bookingId/folio', authorizePermission('folio.view'), folioController.getFolioByBooking);

export default router;
