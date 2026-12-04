import { Router } from 'express';
import { authenticateUser } from '../middleware/authenticate.js';
import { authorizePermission } from '../middleware/authorize.js';
import { resolveTenant, validateTenantOwnership } from '../middleware/resolveTenant.js';
import * as auditController from '../controllers/audit.controller.js';

const router = Router();

router.use(authenticateUser, resolveTenant, validateTenantOwnership);

router.get('/', authorizePermission('audit.view'), auditController.getAuditLogs);

export default router;
