import { validationResult } from 'express-validator';
import { ApiError } from '../utils/apiError.js';

/**
 * Validates express-validator results and forwards structured 400 errors.
 */
export function validateRequest(req, _res, next) {
  const result = validationResult(req);
  if (result.isEmpty()) {
    return next();
  }

  const formattedErrors = result.array({ onlyFirstError: true }).map((err) => ({
    field: err.path || err.param,
    message: err.msg,
  }));

  return next(new ApiError(400, 'Validation failed', formattedErrors));
}

/**
 * Rejects request bodies containing unexpected keys outside `allowedFields`.
 */
export function rejectUnknownFields(allowedFields = []) {
  const allowedSet = new Set(allowedFields);
  return function validateAllowedFields(req, _res, next) {
    if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
      return next();
    }
    const unexpected = Object.keys(req.body).filter((key) => !allowedSet.has(key));
    if (unexpected.length > 0) {
      return next(
        new ApiError(
          400,
          'Validation failed',
          unexpected.map((field) => ({
            field,
            message: `Unexpected field '${field}' is not allowed`,
          }))
        )
      );
    }
    return next();
  };
}
