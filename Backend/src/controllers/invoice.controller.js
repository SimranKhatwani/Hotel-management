import { sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import * as invoiceService from '../services/invoice.service.js';

export const createInvoice = asyncHandler(async (req, res) => {
  const result = await invoiceService.generateOrFinalizeInvoice({
    bookingId: req.body.bookingId,
    tenantId: req.tenant._id,
    callerUser: req.user,
    callerRole: req.role,
    membership: req.membership,
    finalize: req.body.finalize !== false,
  });
  return sendSuccess(res, {
    statusCode: result.alreadyFinalized ? 200 : 201,
    message: result.alreadyFinalized ? 'Finalized invoice retrieved' : 'Invoice generated successfully',
    data: { invoice: result.invoice },
  });
});

export const getInvoices = asyncHandler(async (req, res) => {
  const result = await invoiceService.listInvoices({
    tenantId: req.tenant._id,
    callerUser: req.user,
    callerRole: req.role,
    membership: req.membership,
    query: req.query,
  });
  return sendSuccess(res, { statusCode: 200, message: 'Invoices fetched successfully', data: result });
});

export const getInvoice = asyncHandler(async (req, res) => {
  const result = await invoiceService.getInvoiceById({
    invoiceId: req.params.id,
    tenantId: req.tenant._id,
    callerUser: req.user,
    callerRole: req.role,
    membership: req.membership,
  });
  return sendSuccess(res, { statusCode: 200, message: 'Invoice fetched successfully', data: result });
});

export const getInvoiceByBooking = asyncHandler(async (req, res) => {
  const result = await invoiceService.getInvoiceByBooking({
    bookingId: req.params.bookingId,
    tenantId: req.tenant?._id || null,
    callerUser: req.user,
    callerRole: req.role,
    membership: req.membership,
  });
  return sendSuccess(res, { statusCode: 200, message: 'Booking invoice fetched successfully', data: result });
});
