import { Router } from 'express';
import * as publicController from './public.controller.js';

const router = Router();

router.get('/hotels', publicController.getHotels);
router.get('/hotels/:slug', publicController.getHotelBySlug);
router.get('/hotels/:propertyId/room-categories', publicController.getHotelRoomCategories);
router.get('/hotels/:propertyId/availability', publicController.getHotelAvailability);
router.get('/hotels/:propertyId/services', publicController.getHotelServices);

export default router;
