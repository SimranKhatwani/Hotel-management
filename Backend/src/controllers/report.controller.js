import { sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import * as reportService from '../services/report.service.js';

export const getDashboard = asyncHandler(async (req, res) => {
  const result = await reportService.getDashboardReport({
    tenantId: req.tenant?._id || null,
    callerUser: req.user,
    callerRole: req.role,
    membership: req.membership,
    query: req.query,
  });
  return sendSuccess(res, { statusCode: 200, message: 'Dashboard report fetched', data: result });
});

export const getRevenue = asyncHandler(async (req, res) => {
  const result = await reportService.getRevenueReport({
    tenantId: req.tenant?._id || null,
    callerUser: req.user,
    callerRole: req.role,
    membership: req.membership,
    query: req.query,
  });
  return sendSuccess(res, { statusCode: 200, message: 'Revenue report fetched', data: result });
});

export const getOccupancy = asyncHandler(async (req, res) => {
  const result = await reportService.getOccupancyReport({
    tenantId: req.tenant?._id || null,
    callerUser: req.user,
    callerRole: req.role,
    membership: req.membership,
    query: req.query,
  });
  return sendSuccess(res, { statusCode: 200, message: 'Occupancy report fetched', data: result });
});

export const getBookings = asyncHandler(async (req, res) => {
  const result = await reportService.getBookingsReport({
    tenantId: req.tenant?._id || null,
    callerUser: req.user,
    callerRole: req.role,
    membership: req.membership,
    query: req.query,
  });
  return sendSuccess(res, { statusCode: 200, message: 'Bookings report fetched', data: result });
});

export const getPayments = asyncHandler(async (req, res) => {
  const result = await reportService.getPaymentsReport({
    tenantId: req.tenant?._id || null,
    callerUser: req.user,
    callerRole: req.role,
    membership: req.membership,
    query: req.query,
  });
  return sendSuccess(res, { statusCode: 200, message: 'Payments report fetched', data: result });
});

export const getGst = asyncHandler(async (req, res) => {
  const result = await reportService.getGstReport({
    tenantId: req.tenant?._id || null,
    callerUser: req.user,
    callerRole: req.role,
    membership: req.membership,
    query: req.query,
  });
  return sendSuccess(res, { statusCode: 200, message: 'GST report fetched', data: result });
});

export const exportReport = asyncHandler(async (req, res) => {
  await reportService.streamReportCsv({
    res,
    tenantId: req.tenant?._id || null,
    callerUser: req.user,
    callerRole: req.role,
    membership: req.membership,
    query: req.query,
  });
});
