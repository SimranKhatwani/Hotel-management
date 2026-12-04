import crypto from 'node:crypto';
import { env } from '../config/env.js';

const LOG_PRIORITY = {
  debug: 10,
  info: 20,
  warn: 30,
  error: 40,
};

function getConfiguredLogThreshold() {
  return LOG_PRIORITY[env.LOG_LEVEL] ?? LOG_PRIORITY.info;
}

export function writeStructuredLog(level, payload, sink = console) {
  const levelPrio = LOG_PRIORITY[level] ?? LOG_PRIORITY.info;
  if (levelPrio < getConfiguredLogThreshold()) {
    return null;
  }

  const entry = {
    timestamp: new Date().toISOString(),
    level,
    ...payload,
  };

  if (level === 'error') {
    sink.error(JSON.stringify(entry));
  } else if (level === 'warn') {
    sink.warn(JSON.stringify(entry));
  } else {
    sink.log(JSON.stringify(entry));
  }

  return entry;
}

/**
 * Structured HTTP request logging middleware.
 * Records correlationId, HTTP method, normalized route/path, status code, response duration,
 * and safe tenant/user identifiers without ever logging credentials, tokens, cookies, or secrets.
 */
export function createRequestLogger({ sink = console, emitAccessLogs = true } = {}) {
  return function requestLogger(req, res, next) {
    const startNs = process.hrtime.bigint();
    const correlationId =
      req.get('x-request-id') || req.get('x-correlation-id') || crypto.randomUUID();

    req.correlationId = correlationId;
    res.setHeader('X-Request-Id', correlationId);

    res.on('finish', () => {
      if (!emitAccessLogs && res.statusCode < 400) return;

      const durationMs = Number((Number(process.hrtime.bigint() - startNs) / 1e6).toFixed(2));
      const routePath = (req.originalUrl || req.url || '/').split('?')[0];
      const level = res.statusCode >= 500 ? 'error' : res.statusCode >= 400 ? 'warn' : 'info';

      writeStructuredLog(
        level,
        {
          type: 'http_request',
          correlationId,
          method: req.method,
          path: routePath,
          statusCode: res.statusCode,
          durationMs,
          userId: req.user?._id ? req.user._id.toString() : null,
          tenantId: req.tenant?._id ? req.tenant._id.toString() : null,
          ip: req.ip || null,
        },
        sink
      );
    });

    next();
  };
}

export const requestLogger = createRequestLogger({
  emitAccessLogs: env.NODE_ENV !== 'test' || process.env.ENABLE_TEST_LOGS === 'true',
});
