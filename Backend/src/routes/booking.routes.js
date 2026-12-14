import { Router } from 'express';
import { body, param, query } from 'express-validator';
import { authenticateUser } from '../middleware/authenticate.js';
import { authorizePermission } from '../middleware/authorize.js';
import { resolveBranch, validateBranchAccess } from '../middleware/resolveBranch.js';
import { resolveTenant, validateTenantOwnership } from '../middleware/resolveTenant.js';
import { rejectUnknownFields, validateRequest } from '../middleware/validateRequest.js';
import { BOOKING_SOURCES, BOOKING_STATUS } from '../utils/constants.js';
import * as folioController from '../controllers/folio.controller.js';
import * as invoiceController from '../controllers/invoice.controller.js';
import * as paymentController from '../controllers/payment.controller.js';
import * as bookingController from '../controllers/booking.controller.js';

const router = Router();

const idParamValidation = [
  param('id').isMongoId().withMessage('Invalid booking ID format'),
];

const createBookingValidation = [
  body('checkIn').isISO8601().withMessage('checkIn must be a valid ISO date'),
  body('checkOut').isISO8601().withMessage('checkOut must be a valid ISO date'),
  body('guest.phone').optional({ nullable: true, checkFalsy: true }).matches(/^\d{10}$/).withMessage('Guest phone must contain exactly 10 digits'),
  body('guestDetails.phone').optional({ nullable: true, checkFalsy: true }).matches(/^\d{10}$/).withMessage('Guest phone must contain exactly 10 digits'),
  body('guestPhone').optional({ nullable: true, checkFalsy: true }).matches(/^\d{10}$/).withMessage('Guest phone must contain exactly 10 digits'),
  body('adults').optional().isInt({ min: 1 }),
  body('children').optional().isInt({ min: 0 }),
  body('source').optional().isIn(Object.values(BOOKING_SOURCES)),
  body('bookingStatus').optional().isIn([BOOKING_STATUS.PENDING, BOOKING_STATUS.CONFIRMED]),
  body('couponCode').optional({ nullable: true, checkFalsy: true }).trim(),
];

const updateBookingValidation = [
  ...idParamValidation,
  body('checkIn').optional().isISO8601().withMessage('checkIn must be a valid ISO date'),
  body('checkOut')
    .optional()
    .isISO8601()
    .withMessage('checkOut must be a valid ISO date')
    .custom((value, { req }) => {
      if (req.body.checkIn && new Date(value) <= new Date(req.body.checkIn)) {
        throw new Error('checkOut must be after checkIn');
      }
      return true;
    }),
  body('adults').optional().isInt({ min: 1 }).withMessage('adults must be at least 1'),
  body('children').optional().isInt({ min: 0 }).withMessage('children must be >= 0'),
  body('roomIds').optional().isArray({ min: 1 }).withMessage('roomIds must be a non-empty array'),
  body('roomIds.*').optional().isMongoId().withMessage('Each roomId must be a valid MongoDB ID'),
  body('rooms').optional().isArray({ min: 1 }).withMessage('rooms must be a non-empty array'),
  body('categoryId').optional().isMongoId().withMessage('categoryId must be a valid MongoDB ID'),
  body('numberOfRooms').optional().isInt({ min: 1, max: 20 }),
  body('mealPlan').optional().isString().trim().isLength({ min: 1, max: 50 }),
  body('specialRequests').optional({ nullable: true }).isString().trim().isLength({ max: 1000 }),
];

const cancelBookingValidation = [
  ...idParamValidation,
  body('reason').optional({ nullable: true }).isString().trim().isLength({ max: 500 }),
];

const calendarValidation = [
  query('startDate').optional().isISO8601().withMessage('startDate must be a valid ISO date'),
  query('endDate')
    .optional()
    .isISO8601()
    .withMessage('endDate must be a valid ISO date')
    .custom((value, { req }) => {
      if (req.query.startDate && new Date(value) < new Date(req.query.startDate)) {
        throw new Error('endDate must not be before startDate');
      }
      return true;
    }),
  query('propertyId').optional().isMongoId().withMessage('propertyId must be a valid MongoDB ID'),
];

const statusValidation = [
  ...idParamValidation,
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
router.get(
  '/calendar',
  authorizePermission('booking.view'),
  calendarValidation,
  validateRequest,
  bookingController.getBookingsCalendar
);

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
router.get('/:id', authorizePermission('booking.view'), idParamValidation, validateRequest, bookingController.getBooking);
router.put(
  '/:id',
  authorizePermission('booking.update'),
  updateBookingValidation,
  validateRequest,
  rejectUnknownFields([
    'checkIn',
    'checkOut',
    'adults',
    'children',
    'roomIds',
    'rooms',
    'categoryId',
    'numberOfRooms',
    'mealPlan',
    'specialRequests',
  ]),
  bookingController.updateBooking
);
router.patch(
  '/:id/status',
  authorizePermission('booking.update'),
  statusValidation,
  validateRequest,
  bookingController.updateBookingStatus
);
router.post(
  '/:id/cancel',
  authorizePermission('booking.cancel'),
  cancelBookingValidation,
  validateRequest,
  rejectUnknownFields(['reason']),
  bookingController.cancelBooking
);
router.get('/:id/rooms', authorizePermission('booking.view'), bookingController.getBookingRooms);
router.get('/:bookingId/payments', authorizePermission('payment.view'), paymentController.getPaymentsByBooking);
router.get('/:bookingId/invoice', authorizePermission('invoice.view'), invoiceController.getInvoiceByBooking);
router.get('/:bookingId/folio', authorizePermission('folio.view'), folioController.getFolioByBooking);

export default router;
