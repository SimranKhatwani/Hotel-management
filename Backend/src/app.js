import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { env, normalizeOriginUrl, parseAllowedOrigins } from './config/env.js';
import { errorHandler } from './middleware/errorHandler.js';
import { notFound } from './middleware/notFound.js';
import { globalApiLimiter, publicApiLimiter } from './middleware/rateLimiter.js';
import { requestLogger } from './middleware/requestLogger.js';
import apiRoutes from './routes/index.js';
import { ApiError } from './utils/apiError.js';

export function createApp({
  allowedOrigins = null,
  requestLoggerMiddleware = requestLogger,
  globalLimiterMiddleware = globalApiLimiter,
  publicLimiterMiddleware = publicApiLimiter,
} = {}) {
  const app = express();
  const configuredOrigins = allowedOrigins
    ? allowedOrigins.map((o) => normalizeOriginUrl(o))
    : parseAllowedOrigins(
        process.env.CLIENT_URL || env.CLIENT_URL,
        process.env.ALLOWED_ORIGINS || ''
      );
  const allowedOriginSet = new Set(configuredOrigins);

  app.set('trust proxy', 1);

  app.use(helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  }));
  app.use(
    cors({
      origin(requestOrigin, callback) {
        // Mobile apps, curl/server-to-server, and webhooks may have no browser Origin header
        if (!requestOrigin) {
          return callback(null, true);
        }
        try {
          const normalized = normalizeOriginUrl(requestOrigin);
          if (allowedOriginSet.has(normalized)) {
            return callback(null, true);
          }
          if (env.NODE_ENV !== 'production') {
            const originUrl = new URL(normalized);
            if (['localhost', '127.0.0.1'].includes(originUrl.hostname)) {
              return callback(null, true);
            }
          }
        } catch {
          // Malformed Origin header falls through to 403 rejection
        }
        return callback(new ApiError(403, `CORS policy blocked origin '${requestOrigin}'.`));
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: [
        'Content-Type',
        'Authorization',
        'x-tenant-id',
        'x-branch-id',
        'x-property-id',
        'x-request-id',
        'x-client-platform',
      ],
    })
  );

  // Capture rawBody buffer for cryptographic payment webhook signature verification
  app.use(
    express.json({
      limit: '64kb',
      verify: (req, _res, buf) => {
        req.rawBody = buf;
      },
    })
  );
  app.use(express.urlencoded({ extended: true, limit: '64kb' }));
  app.use(cookieParser());
  app.use(requestLoggerMiddleware);

  if (globalLimiterMiddleware) {
    app.use('/api', globalLimiterMiddleware);
  }
  if (publicLimiterMiddleware) {
    app.use('/api/public', publicLimiterMiddleware);
  }

  app.use('/api', apiRoutes);

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
