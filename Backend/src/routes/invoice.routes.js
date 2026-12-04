import { Router } from 'express';
import { body } from 'express-validator';
import { authenticateUser } from '../middleware/authenticate.js';
import { authorizePermission } from '../middleware/authorize.js';
import { resolveTenant, validateTenantOwnership } from '../middleware/resolveTenant.js';
import { validateRequest } from '../middleware/validateRequest.js';
import * as invoiceController from '../controllers/invoice.controller.js';

const router = Router();

router.use(authenticateUser, resolveTenant, validateTenantOwnership);

router.post(
  '/',
  authorizePermission('invoice.create'),
  [body('bookingId').notEmpty().withMessage('bookingId is required')],
  validateRequest,
  invoiceController.createInvoice
);
router.get('/', authorizePermission('invoice.view'), invoiceController.getInvoices);
router.get('/:id', authorizePermission('invoice.view'), invoiceController.getInvoice);

export default router;
