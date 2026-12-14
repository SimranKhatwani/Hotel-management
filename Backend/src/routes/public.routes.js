import { Router } from 'express';
import { body, param, query } from 'express-validator';
import { optionalAuthenticateUser } from '../middleware/authenticate.js';
import { validateRequest } from '../middleware/validateRequest.js';
import { WEBSITE_CONTENT_TYPES } from '../models/websiteContent.model.js';
import * as publicController from '../controllers/public.controller.js';
import * as websiteContentController from '../controllers/websiteContent.controller.js';

const router = Router();

const listHotelsValidation = [
  query('page').optional().isInt({ min: 1 }).withMessage('page must be a positive integer'),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('limit must be between 1 and 100'),
  query('city').optional().isString().trim().isLength({ max: 100 }),
  query('search').optional().isString().trim().isLength({ max: 100 }),
];

const propertyIdValidation = [
  param('propertyId').isMongoId().withMessage('Invalid propertyId format'),
];

const websiteContentValidation = [
  ...propertyIdValidation,
  query('type').optional().isIn(WEBSITE_CONTENT_TYPES),
];

const availabilityValidation = [
  ...propertyIdValidation,
  query('checkIn')
    .notEmpty()
    .withMessage('checkIn is required')
    .isISO8601()
    .withMessage('checkIn must be a valid ISO date'),
  query('checkOut')
    .notEmpty()
    .withMessage('checkOut is required')
    .isISO8601()
    .withMessage('checkOut must be a valid ISO date')
    .custom((value, { req }) => {
      if (req.query.checkIn && new Date(value) <= new Date(req.query.checkIn)) {
        throw new Error('checkOut must be strictly after checkIn');
      }
      return true;
    }),
  query('categoryId').optional().isMongoId().withMessage('Invalid categoryId format'),
  query('adults').optional().isInt({ min: 1, max: 50 }).withMessage('adults must be between 1 and 50'),
  query('numberOfRooms').optional().isInt({ min: 1, max: 20 }).withMessage('numberOfRooms must be between 1 and 20'),
];

const publicBookingValidation = [
  ...propertyIdValidation,
  body('categoryId').optional().isMongoId().withMessage('Invalid categoryId format'),
  body('numberOfRooms').optional().isInt({ min: 1, max: 20 }),
  body('checkIn').notEmpty().isISO8601().withMessage('checkIn must be a valid ISO date'),
  body('checkOut')
    .notEmpty()
    .isISO8601()
    .withMessage('checkOut must be a valid ISO date')
    .custom((value, { req }) => {
      if (req.body.checkIn && new Date(value) <= new Date(req.body.checkIn)) {
        throw new Error('checkOut must be strictly after checkIn');
      }
      return true;
    }),
  body('adults').optional().isInt({ min: 1, max: 50 }),
  body('children').optional().isInt({ min: 0, max: 50 }),
  body('guest.name').trim().notEmpty().withMessage('Guest name is required'),
  body('guest.phone').trim().matches(/^\d{10}$/).withMessage('Guest phone must contain exactly 10 digits'),
  body('guest.email').optional({ checkFalsy: true }).isEmail().withMessage('Invalid guest email'),
];

router.get('/hotels', listHotelsValidation, validateRequest, publicController.getHotels);
router.get('/hotels/:slug', publicController.getHotelBySlug);
router.get(
  '/hotels/:propertyId/website-content',
  websiteContentValidation,
  validateRequest,
  websiteContentController.getPublicWebsiteContent
);
router.get('/website-assets/:filename', websiteContentController.getPublicWebsiteAsset);
router.get(
  '/hotels/:propertyId/room-categories',
  propertyIdValidation,
  validateRequest,
  publicController.getHotelRoomCategories
);
router.get(
  '/hotels/:propertyId/availability',
  availabilityValidation,
  validateRequest,
  publicController.getHotelAvailability
);
router.get(
  '/hotels/:propertyId/services',
  propertyIdValidation,
  validateRequest,
  publicController.getHotelServices
);
router.get(
  '/hotels/:propertyId/coupons',
  propertyIdValidation,
  validateRequest,
  publicController.getHotelCoupons
);
router.post(
  '/hotels/:propertyId/coupons/validate',
  optionalAuthenticateUser,
  propertyIdValidation,
  validateRequest,
  publicController.validateHotelCoupon
);
const tableReservationValidation = [
  ...propertyIdValidation,
  body('guestName').trim().notEmpty().withMessage('Guest name is required'),
  body('guestPhone').trim().matches(/^\d{10}$/).withMessage('Guest phone must contain exactly 10 digits'),
  body('guestEmail').optional({ checkFalsy: true }).isEmail().withMessage('Invalid guest email'),
  body('reservationDate').trim().matches(/^\d{4}-\d{2}-\d{2}$/).withMessage('reservationDate must be YYYY-MM-DD'),
  body('timeSlot').trim().notEmpty().withMessage('timeSlot is required'),
  body('partySize').optional().isInt({ min: 1, max: 30 }),
];

router.post(
  '/hotels/:propertyId/bookings',
  optionalAuthenticateUser,
  publicBookingValidation,
  validateRequest,
  publicController.createHotelBooking
);

router.post(
  '/hotels/:propertyId/table-reservations',
  optionalAuthenticateUser,
  tableReservationValidation,
  validateRequest,
  publicController.createTableReservation
);

router.get(
  '/hotels/:propertyId/menus',
  propertyIdValidation,
  validateRequest,
  publicController.getHotelMenus
);

export default router;
