import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Router } from 'express';
import mongoose from 'mongoose';
import { checkDatabaseReadiness } from '../config/database.js';
import auditRoutes from '../modules/auditLogs/audit.routes.js';
import authRoutes from '../modules/auth/auth.routes.js';
import bookingRoutes from '../modules/bookings/booking.routes.js';
import branchRoutes from '../modules/branches/branch.routes.js';
import couponRoutes from '../modules/coupons/coupon.routes.js';
import customerRoutes from '../modules/customer/customer.routes.js';
import folioRoutes from '../modules/folios/folio.routes.js';
import frontdeskRoutes from '../modules/frontdesk/frontdesk.routes.js';
import guestRoutes from '../modules/guests/guest.routes.js';
import hotelProfileRoutes from '../modules/hotelProfile/hotelProfile.routes.js';
import housekeepingRoutes from '../modules/housekeeping/housekeeping.routes.js';
import invoiceRoutes from '../modules/invoices/invoice.routes.js';
import maintenanceRoutes from '../modules/maintenance/maintenance.routes.js';
import notificationRoutes from '../modules/notifications/notification.routes.js';
import paymentRoutes from '../modules/payments/payment.routes.js';
import permissionRoutes from '../modules/permissions/permission.routes.js';
import planRoutes from '../modules/plans/plan.routes.js';
import publicRoutes from '../modules/public/public.routes.js';
import rateRoutes from '../modules/rates/rate.routes.js';
import reportRoutes from '../modules/reports/report.routes.js';
import roleRoutes from '../modules/roles/role.routes.js';
import roomCategoryRoutes from '../modules/roomCategories/roomCategory.routes.js';
import roomRoutes from '../modules/rooms/room.routes.js';
import serviceRoutes from '../modules/services/service.routes.js';
import serviceOrderRoutes from '../modules/services/serviceOrder.routes.js';
import staffRoutes from '../modules/staff/staff.routes.js';
import subscriptionRoutes from '../modules/subscriptions/subscription.routes.js';
import tenantRoutes from '../modules/tenants/tenant.routes.js';
import userRoutes from '../modules/users/user.routes.js';
import { sendSuccess } from '../utils/apiResponse.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const openApiDoc = JSON.parse(
  fs.readFileSync(path.resolve(__dirname, '../../docs/openapi.json'), 'utf8')
);

const router = Router();
let shuttingDown = false;

router.get('/docs/openapi.json', (_req, res) => {
  res.status(200).json(openApiDoc);
});

export function markShuttingDown(value = true) {
  shuttingDown = Boolean(value);
}

router.get('/health', (_req, res) => {
  const dbReady = mongoose.connection.readyState === 1;
  return sendSuccess(res, {
    statusCode: dbReady ? 200 : 503,
    message: dbReady ? 'API is healthy' : 'Database connection unavailable',
    data: {
      status: dbReady ? 'UP' : 'DEGRADED',
      database: dbReady ? 'connected' : 'disconnected',
      timestamp: new Date().toISOString(),
    },
  });
});

router.get('/ready', async (_req, res) => {
  if (shuttingDown) {
    return sendSuccess(res, {
      statusCode: 503,
      message: 'Server is shutting down',
      data: {
        ready: false,
        database: 'shutting_down',
        transactionsSupported: false,
        timestamp: new Date().toISOString(),
      },
    });
  }

  const dbStatus = await checkDatabaseReadiness();
  return sendSuccess(res, {
    statusCode: dbStatus.ready ? 200 : 503,
    message: dbStatus.ready ? 'Service is ready' : 'Service is not ready',
    data: {
      ready: dbStatus.ready,
      database: dbStatus.database,
      transactionsSupported: dbStatus.transactionsSupported,
      uptimeSeconds: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
    },
  });
});

router.use('/auth', authRoutes);
router.use('/users', userRoutes);
router.use('/roles', roleRoutes);
router.use('/permissions', permissionRoutes);
router.use('/staff', staffRoutes);
router.use('/tenants', tenantRoutes);
router.use('/branches', branchRoutes);
router.use('/plans', planRoutes);
router.use('/subscriptions', subscriptionRoutes);
router.use('/hotel-profile', hotelProfileRoutes);
router.use('/room-categories', roomCategoryRoutes);
router.use('/rooms', roomRoutes);
router.use('/rates', rateRoutes);
router.use('/guests', guestRoutes);
router.use('/coupons', couponRoutes);
router.use('/bookings', bookingRoutes);
router.use('/payments', paymentRoutes);
router.use('/invoices', invoiceRoutes);
router.use('/folios', folioRoutes);
router.use('/services', serviceRoutes);
router.use('/service-orders', serviceOrderRoutes);
router.use('/frontdesk', frontdeskRoutes);
router.use('/housekeeping', housekeepingRoutes);
router.use('/maintenance', maintenanceRoutes);
router.use('/notifications', notificationRoutes);
router.use('/audit-logs', auditRoutes);
router.use('/reports', reportRoutes);
router.use('/public', publicRoutes);
router.use('/customer', customerRoutes);

export default router;
