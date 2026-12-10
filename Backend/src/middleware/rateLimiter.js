import rateLimit, { ipKeyGenerator } from 'express-rate-limit';
import { env } from '../config/env.js';

function getUserOrIpKey(req) {
  if (req.user?._id) {
    return `user:${req.user._id.toString()}`;
  }
  return `ip:${ipKeyGenerator(req.ip)}`;
}

/**
 * Factory to create standardized express-rate-limit middleware instances.
 * NOTE: In multi-instance production deployments, supply a shared external store
 * (such as rate-limit-redis) via the `store` option.
 */
export function createApiRateLimiter({
  windowMs,
  max,
  message,
  keyGenerator = getUserOrIpKey,
  skip = undefined,
}) {
  return rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator,
    skip,
    message: {
      success: false,
      message,
    },
  });
}

export const authLimiter = createApiRateLimiter({
  windowMs: env.RATE_LIMIT_AUTH_WINDOW_MS,
  max: env.RATE_LIMIT_AUTH_MAX,
  keyGenerator: (req) => `ip:${ipKeyGenerator(req.ip)}`,
  message: 'Too many authentication attempts. Please try again later.',
});

export const strictAuthLimiter = createApiRateLimiter({
  windowMs: env.RATE_LIMIT_AUTH_WINDOW_MS,
  max: env.RATE_LIMIT_STRICT_AUTH_MAX,
  keyGenerator: (req) => `ip:${ipKeyGenerator(req.ip)}`,
  message: 'Too many security verification or recovery requests. Please try again later.',
});

const isWebsiteAssetRequest = (req) => {
  const target = req.originalUrl || req.path || '';
  return (
    target.includes('/public/website-assets/') ||
    target.includes('/website-content/assets/')
  );
};

export const publicApiLimiter = createApiRateLimiter({
  windowMs: env.RATE_LIMIT_PUBLIC_WINDOW_MS,
  max: env.RATE_LIMIT_PUBLIC_MAX,
  keyGenerator: (req) => `ip:${ipKeyGenerator(req.ip)}`,
  skip: isWebsiteAssetRequest,
  message: 'Too many public requests from this IP. Please slow down and try again.',
});

export const globalApiLimiter = createApiRateLimiter({
  windowMs: env.RATE_LIMIT_GLOBAL_WINDOW_MS,
  max: env.RATE_LIMIT_GLOBAL_MAX,
  skip: (req) =>
    isWebsiteAssetRequest(req) ||
    req.path === '/health' ||
    req.originalUrl === '/api/health' ||
    req.path === '/ready' ||
    req.originalUrl === '/api/ready' ||
    req.path === '/payments/webhook',
  message: 'API rate limit exceeded. Please try again shortly.',
});
