import { env } from '../config/env.js';
import { sendError } from '../utils/apiResponse.js';
import { writeStructuredLog } from './requestLogger.js';

/**
 * Centralized Express error handler.
 */
export function errorHandler(err, req, res, _next) {
  let statusCode = err.statusCode || 500;
  let message = err.message || 'Internal server error';
  let errors = err.errors || null;

  if (err.name === 'ValidationError') {
    statusCode = 400;
    message = 'Database validation failed';
    errors = Object.values(err.errors || {}).map((e) => ({
      field: e.path,
      message: e.message,
    }));
  } else if (err.name === 'CastError') {
    statusCode = 400;
    message = `Invalid identifier format for field '${err.path}'`;
  } else if (err.code === 11000) {
    statusCode = 409;
    const duplicateFields = Object.keys(err.keyPattern || err.keyValue || {});
    message = duplicateFields.length
      ? `Duplicate value for ${duplicateFields.join(', ')}`
      : 'Duplicate resource conflict';
  } else if (err.name === 'JsonWebTokenError') {
    statusCode = 401;
    message = 'Invalid authentication token';
  } else if (err.name === 'TokenExpiredError') {
    statusCode = 401;
    message = 'Authentication token has expired';
  }

  if (statusCode >= 500 && env.IS_PRODUCTION) {
    message = 'Internal server error';
    errors = null;
  }

  if (statusCode >= 500 && env.NODE_ENV !== 'test') {
    writeStructuredLog('error', {
      type: 'http_error',
      correlationId: req?.correlationId || null,
      method: req?.method || null,
      path: (req?.originalUrl || req?.url || '').split('?')[0],
      statusCode,
      errorName: err.name || 'Error',
      message: err.message,
    });
  }

  return sendError(res, { statusCode, message, errors });
}
