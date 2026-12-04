import { sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import * as hotelProfileService from '../services/hotelProfile.service.js';

export const getHotelProfiles = asyncHandler(async (req, res) => {
  const result = await hotelProfileService.listHotelProfiles({
    tenantId: req.tenant._id,
    callerUser: req.user,
    callerRole: req.role,
    membership: req.membership,
    query: req.query,
  });
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Hotel profile(s) fetched successfully',
    data: result,
  });
});

export const getHotelProfileByProperty = asyncHandler(async (req, res) => {
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Hotel profile fetched successfully',
    data: { profile: req.branch },
  });
});

export const saveHotelProfile = asyncHandler(async (req, res) => {
  const result = await hotelProfileService.upsertHotelProfile(req.branch, req.body);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Hotel profile saved successfully',
    data: result,
  });
});
