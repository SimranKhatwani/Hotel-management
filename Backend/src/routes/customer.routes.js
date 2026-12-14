import { Router } from 'express';
import { body } from 'express-validator';
import { authenticateUser } from '../middleware/authenticate.js';
import { authorizePermission, authorizeRole } from '../middleware/authorize.js';
import { validateRequest } from '../middleware/validateRequest.js';
import * as folioController from '../controllers/folio.controller.js';
import * as invoiceController from '../controllers/invoice.controller.js';
import * as paymentController from '../controllers/payment.controller.js';
import * as customerController from '../controllers/customer.controller.js';

const router = Router();

const createCustomerBookingValidation = [
  body('propertyId').notEmpty().withMessage('propertyId is required'),
  body('checkIn').isISO8601().withMessage('checkIn must be a valid ISO date'),
  body('checkOut').isISO8601().withMessage('checkOut must be a valid ISO date'),
  body('guest.phone').optional({ nullable: true, checkFalsy: true }).matches(/^\d{10}$/).withMessage('Guest phone must contain exactly 10 digits'),
  body('guestPhone').optional({ nullable: true, checkFalsy: true }).matches(/^\d{10}$/).withMessage('Guest phone must contain exactly 10 digits'),
  body('adults').optional().isInt({ min: 1 }),
  body('children').optional().isInt({ min: 0 }),
];

router.use(authenticateUser, authorizeRole('CUSTOMER'));

router.post(
  '/bookings',
  authorizePermission('customer.booking.create'),
  createCustomerBookingValidation,
  validateRequest,
  customerController.createCustomerBooking
);
router.get('/bookings', authorizePermission('customer.booking.view'), customerController.getCustomerBookings);
router.get('/bookings/:id', authorizePermission('customer.booking.view'), customerController.getCustomerBooking);
router.post('/bookings/:id/cancel', authorizePermission('customer.booking.cancel'), customerController.cancelCustomerBooking);

router.get('/bookings/:bookingId/payments', authorizePermission('customer.booking.view'), paymentController.getPaymentsByBooking);
router.get('/bookings/:bookingId/invoice', authorizePermission('customer.booking.view'), invoiceController.getInvoiceByBooking);
router.get('/bookings/:bookingId/folio', authorizePermission('customer.booking.view'), folioController.getFolioByBooking);

router.get('/notifications', customerController.getCustomerNotifications);
router.patch('/notifications/read-all', customerController.markAllCustomerNotificationsRead);
router.patch('/notifications/:id/read', customerController.markCustomerNotificationRead);

router.get('/table-reservations', customerController.getCustomerTableReservations);
router.post('/table-reservations', customerController.createCustomerTableReservation);
router.post('/table-reservations/:id/cancel', customerController.cancelCustomerTableReservation);

// Customer Room Service Orders (strictly verified active stays & own bookings only)
router.get('/room-service/eligible-bookings', customerController.getCustomerRoomServiceBookings);
router.get('/room-service/orders', customerController.getCustomerRoomServiceOrders);
router.post(
  '/room-service/orders',
  [
    body('bookingId').isMongoId().withMessage('Valid bookingId is required'),
    body('items').isArray({ min: 1 }).withMessage('Select at least one dish'),
  ],
  validateRequest,
  customerController.createCustomerRoomServiceOrder
);
router.post('/room-service/orders/:id/cancel', customerController.cancelCustomerRoomServiceOrder);

export default router;
