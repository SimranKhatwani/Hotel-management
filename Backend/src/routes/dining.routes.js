import { Router } from 'express';
import { body, param } from 'express-validator';
import { authenticateUser } from '../middleware/authenticate.js';
import { authorizePermission } from '../middleware/authorize.js';
import { resolveBranch, validateBranchAccess } from '../middleware/resolveBranch.js';
import { resolveTenant, validateTenantOwnership } from '../middleware/resolveTenant.js';
import { validateRequest } from '../middleware/validateRequest.js';
import {
  DINING_ORDER_STATUS,
  MENU_SECTIONS,
  RESTAURANT_BILL_METHODS,
  TABLE_RESERVATION_STATUS,
} from '../models/index.js';
import * as diningController from '../controllers/dining.controller.js';

const router = Router();

const idParam = [param('id').isMongoId().withMessage('Invalid ID format')];

router.use(authenticateUser, resolveTenant, validateTenantOwnership);

// Dining Table configuration per property branch & section
router.get('/tables', authorizePermission('service.view'), diningController.getTables);
router.post(
  '/tables',
  resolveBranch,
  validateBranchAccess,
  authorizePermission('service.manage'),
  [
    body('section').isIn(MENU_SECTIONS),
    body('tableNumber').trim().notEmpty(),
    body('capacity').optional().isInt({ min: 1, max: 30 }),
  ],
  validateRequest,
  diningController.createTable
);
router.put(
  '/tables/:id',
  authorizePermission('service.manage'),
  idParam,
  validateRequest,
  diningController.updateTable
);
router.delete(
  '/tables/:id',
  authorizePermission('service.manage'),
  idParam,
  validateRequest,
  diningController.deleteTable
);

// Enhanced Table Reservation lifecycle (section/date filter, table assignment, Seated/Completed)
router.patch(
  '/reservations/:id',
  authorizePermission('service.manage'),
  idParam,
  [
    body('status').optional().isIn(Object.values(TABLE_RESERVATION_STATUS)),
    body('tableId').optional({ nullable: true, checkFalsy: true }).isMongoId(),
  ],
  validateRequest,
  diningController.updateReservationDetails
);

// Unified Dining Orders (Admin/Staff lists both ROOM_SERVICE & RESTAURANT separately via ?orderType=)
router.get('/orders', authorizePermission('service.view'), diningController.getOrders);
router.post(
  '/orders/restaurant',
  resolveBranch,
  validateBranchAccess,
  authorizePermission('service.manage'),
  [
    body('section').isIn(MENU_SECTIONS),
    body('items').isArray({ min: 1 }),
  ],
  validateRequest,
  diningController.createRestaurantOrder
);
router.post(
  '/orders/room-service',
  authorizePermission('service.manage'),
  [
    body('bookingId').isMongoId(),
    body('items').isArray({ min: 1 }),
  ],
  validateRequest,
  diningController.createAdminRoomServiceOrder
);
router.patch(
  '/orders/:id/status',
  authorizePermission('service.manage'),
  idParam,
  [body('status').isIn(Object.values(DINING_ORDER_STATUS))],
  validateRequest,
  diningController.updateOrderStatus
);

// Separate Restaurant Bills (preview, print, Cash/UPI/Card settlement, or authorized Charge to Room)
router.get('/bills', authorizePermission('service.view'), diningController.getBills);
router.get('/bills/:id', authorizePermission('service.view'), idParam, validateRequest, diningController.getBill);
router.post(
  '/bills/:id/pay',
  authorizePermission('payment.create'),
  idParam,
  [
    body('method').isIn(RESTAURANT_BILL_METHODS),
    body('guestName').optional({ nullable: true }).isString().trim().isLength({ max: 120 }),
  ],
  validateRequest,
  diningController.payBill
);

export default router;
