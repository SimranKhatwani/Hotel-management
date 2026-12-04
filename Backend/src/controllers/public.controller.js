import { sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import * as publicService from '../services/public.service.js';

export const getHotels = asyncHandler(async (req, res) => {
  const result = await publicService.listPublicHotels(req.query);
  return sendSuccess(res, { statusCode: 200, message: 'Hotels fetched successfully', data: result });
});

export const getHotelBySlug = asyncHandler(async (req, res) => {
  const result = await publicService.getPublicHotelBySlug(req.params.slug);
  return sendSuccess(res, { statusCode: 200, message: 'Hotel details fetched successfully', data: result });
});

export const getHotelRoomCategories = asyncHandler(async (req, res) => {
  const result = await publicService.getPublicRoomCategories(req.params.propertyId);
  return sendSuccess(res, { statusCode: 200, message: 'Room categories fetched successfully', data: result });
});

export const getHotelAvailability = asyncHandler(async (req, res) => {
  const result = await publicService.getPublicAvailability({
    propertyId: req.params.propertyId,
    query: req.query,
  });
  return sendSuccess(res, { statusCode: 200, message: 'Room availability fetched successfully', data: result });
});

export const getHotelServices = asyncHandler(async (req, res) => {
  const result = await publicService.getPublicServices(req.params.propertyId);
  return sendSuccess(res, { statusCode: 200, message: 'Hotel services fetched successfully', data: result });
});
