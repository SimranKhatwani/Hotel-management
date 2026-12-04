import { Router } from 'express';
import { authenticateUser } from '../middleware/authenticate.js';
import { authorizePermission } from '../middleware/authorize.js';
import { resolveTenant } from '../middleware/resolveTenant.js';
import * as permissionController from '../controllers/permission.controller.js';

const router = Router();

router.use(authenticateUser, resolveTenant);

router.get('/', authorizePermission('permission.view'), permissionController.getPermissions);

export default router;
