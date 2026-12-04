import { Router } from 'express';
import { authenticateUser } from '../middleware/authenticate.js';
import { authorizePermission } from '../middleware/authorize.js';
import { resolveTenant, validateTenantOwnership } from '../middleware/resolveTenant.js';
import * as notificationController from '../controllers/notification.controller.js';

const router = Router();

router.use(authenticateUser, resolveTenant, validateTenantOwnership);

router.get('/', authorizePermission('notification.view'), notificationController.getNotifications);
router.patch('/read-all', authorizePermission('notification.view'), notificationController.markAllAsRead);
router.patch('/:id/read', authorizePermission('notification.view'), notificationController.markAsRead);

export default router;
