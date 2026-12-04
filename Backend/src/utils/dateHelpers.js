import { ApiError } from './apiError.js';

/**
 * Normalizes a date input to UTC midnight (00:00:00.000Z).
 */
export function normalizeUtcDayStart(dateInput) {
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) {
    throw new ApiError(400, 'Invalid date provided.');
  }
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}

/**
 * Normalizes and validates a check-in / check-out date range as UTC day boundaries.
 */
export function normalizeStayDates(checkInInput, checkOutInput) {
  if (!checkInInput || !checkOutInput) {
    throw new ApiError(400, 'checkIn and checkOut dates are required.');
  }

  const checkInDate = normalizeUtcDayStart(checkInInput);
  const checkOutDate = normalizeUtcDayStart(checkOutInput);

  if (checkOutDate <= checkInDate) {
    throw new ApiError(400, 'checkOut date must be strictly after checkIn date.');
  }

  const numberOfNights = Math.round(
    (checkOutDate.getTime() - checkInDate.getTime()) / (1000 * 60 * 60 * 24)
  );
  return { checkInDate, checkOutDate, numberOfNights };
}
