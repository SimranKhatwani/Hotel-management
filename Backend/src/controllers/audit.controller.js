import { sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import * as auditService from '../services/audit.service.js';

export const getAuditLogs = asyncHandler(async (req, res) => {
  const result = await auditService.listAuditLogs({
    tenantId: req.tenant?._id || null,
    callerUser: req.user,
    callerRole: req.role,
    membership: req.membership,
    query: req.query,
  });
  return sendSuccess(res, { statusCode: 200, message: 'Audit logs fetched successfully', data: result });
});
