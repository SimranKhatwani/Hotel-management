import { sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import * as permissionService from '../services/permission.service.js';

export const getPermissions = asyncHandler(async (req, res) => {
  const result = await permissionService.listPermissions(req.query);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Permissions fetched successfully',
    data: result,
  });
});
