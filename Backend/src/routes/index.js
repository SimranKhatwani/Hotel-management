import { Router } from 'express';
import mongoose from 'mongoose';
import authRoutes from '../modules/auth/auth.routes.js';
import branchRoutes from '../modules/branches/branch.routes.js';
import permissionRoutes from '../modules/permissions/permission.routes.js';
import roleRoutes from '../modules/roles/role.routes.js';
import staffRoutes from '../modules/staff/staff.routes.js';
import tenantRoutes from '../modules/tenants/tenant.routes.js';
import userRoutes from '../modules/users/user.routes.js';
import { sendSuccess } from '../utils/apiResponse.js';

const router = Router();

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

router.use('/auth', authRoutes);
router.use('/users', userRoutes);
router.use('/roles', roleRoutes);
router.use('/permissions', permissionRoutes);
router.use('/staff', staffRoutes);
router.use('/tenants', tenantRoutes);
router.use('/branches', branchRoutes);

export default router;
