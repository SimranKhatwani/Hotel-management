import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const BASE_REQUIRED_VARS = ['PORT', 'NODE_ENV'];
const MONGODB_URI = process.env.MONGODB_URI?.trim() || process.env.MONGO_URI?.trim();
const FRONTEND_URL = process.env.FRONTEND_URL?.trim() || process.env.CLIENT_URL?.trim();
const FRONTEND_URLS = [
  process.env.FRONTEND_URLS,
  process.env.ALLOWED_ORIGINS,
  ...(process.env.NODE_ENV === 'production'
    ? ['https://hotel-management-one-indol.vercel.app']
    : []),
]
  .filter(Boolean)
  .join(',');
const JWT_REQUIRED_VARS = [
  'JWT_ACCESS_SECRET',
  'JWT_REFRESH_SECRET',
  'JWT_ACCESS_EXPIRES_IN',
  'JWT_REFRESH_EXPIRES_IN',
];

const PLACEHOLDER_VALUES = new Set([
  'your_mongodb_connection_string',
  'your_access_token_secret',
  'your_refresh_token_secret',
]);

export function normalizeOriginUrl(rawOrigin) {
  const trimmed = String(rawOrigin || '').trim().replace(/\/+$/, '');
  if (!trimmed || trimmed === '*') {
    throw new Error(`Invalid CORS origin '${rawOrigin}'. Wildcard '*' is not allowed with credentials.`);
  }
  const hasProtocol = /^[a-z][a-z\d+.-]*:\/\//i.test(trimmed);
  const isLoopback = /^(localhost|127\.0\.0\.1)(:\d+)?$/i.test(trimmed);
  const isHostnameWithPort = /^[^/:]+:\d+$/.test(trimmed);
  if (!hasProtocol && trimmed.includes(':') && !isHostnameWithPort) {
    throw new Error(`Malformed CORS origin URL: '${rawOrigin}'.`);
  }
  const originValue = hasProtocol ? trimmed : `${isLoopback ? 'http' : 'https'}://${trimmed}`;
  let parsed;
  try {
    parsed = new URL(originValue);
  } catch {
    throw new Error(`Malformed CORS origin URL: '${rawOrigin}'.`);
  }
  if (!['http:', 'https:'].includes(parsed.protocol)) {
    throw new Error(`Unsupported CORS origin protocol '${parsed.protocol}' for '${rawOrigin}'.`);
  }
  return `${parsed.protocol}//${parsed.host}`;
}

export function parseAllowedOrigins(clientUrl, allowedOriginsRaw = '') {
  const entries = [
    ...(clientUrl ? [clientUrl] : []),
    ...(allowedOriginsRaw ? String(allowedOriginsRaw).split(',') : []),
  ]
    .map((v) => v.trim())
    .filter(Boolean);

  const normalized = [];
  const seen = new Set();
  for (const entry of entries) {
    const origin = normalizeOriginUrl(entry);
    if (!seen.has(origin)) {
      seen.add(origin);
      normalized.push(origin);
    }
  }
  return normalized;
}

function parsePositiveInt(rawValue, fallback) {
  if (rawValue === undefined || rawValue === null || String(rawValue).trim() === '') {
    return fallback;
  }
  const num = Number(rawValue);
  return Number.isInteger(num) && num > 0 ? num : fallback;
}

function checkEnvVars(keys) {
  const missing = [];
  const unconfiguredPlaceholders = [];

  for (const key of keys) {
    const rawValue = process.env[key];
    if (!rawValue || rawValue.trim() === '') {
      missing.push(key);
      continue;
    }

    if (PLACEHOLDER_VALUES.has(rawValue.trim())) {
      unconfiguredPlaceholders.push(key);
    }
  }

  if (missing.length > 0) {
    console.error(
      `[ENV ERROR] Missing required environment variables: ${missing.join(', ')}. ` +
        'Copy .env.example to .env and configure all required values.'
    );
    process.exit(1);
  }

  if (unconfiguredPlaceholders.length > 0) {
    console.error(
      `[ENV ERROR] Placeholder values detected for: ${unconfiguredPlaceholders.join(', ')}. ` +
        'Update .env with valid configuration values before continuing.'
    );
    process.exit(1);
  }
}

function validateBaseEnv() {
  checkEnvVars(BASE_REQUIRED_VARS);

  if (!FRONTEND_URL) {
    console.error('[ENV ERROR] Set FRONTEND_URL (or the legacy CLIENT_URL) to the frontend origin.');
    process.exit(1);
  }

  if (!MONGODB_URI) {
    console.error('[ENV ERROR] Set MONGODB_URI (or the alias MONGO_URI) to the MongoDB connection string.');
    process.exit(1);
  }
  if (PLACEHOLDER_VALUES.has(MONGODB_URI)) {
    console.error('[ENV ERROR] Configure MONGODB_URI (or MONGO_URI) with a real MongoDB connection string.');
    process.exit(1);
  }

  const port = Number(process.env.PORT);
  if (!Number.isInteger(port) || port <= 0 || port > 65535) {
    console.error('[ENV ERROR] PORT must be a valid integer between 1 and 65535.');
    process.exit(1);
  }

  const allowedEnvs = ['development', 'test', 'production'];
  if (!allowedEnvs.includes(process.env.NODE_ENV)) {
    console.error(`[ENV ERROR] NODE_ENV must be one of: ${allowedEnvs.join(', ')}.`);
    process.exit(1);
  }

  try {
    parseAllowedOrigins(FRONTEND_URL, FRONTEND_URLS);
  } catch (err) {
    console.error(`[ENV ERROR] ${err.message}`);
    process.exit(1);
  }
}

/**
 * Validates JWT environment variables required when starting the API server.
 */
export function validateServerEnv() {
  validateBaseEnv();
  checkEnvVars(JWT_REQUIRED_VARS);
}

validateBaseEnv();

export const env = Object.freeze({
  HOST: process.env.HOST?.trim() || '0.0.0.0',
  PORT: Number(process.env.PORT),
  NODE_ENV: process.env.NODE_ENV,
  IS_PRODUCTION: process.env.NODE_ENV === 'production',
  MONGODB_URI,
  MONGODB_DB_NAME: process.env.MONGODB_DB_NAME?.trim() || 'hotel_management_saas',
  JWT_ACCESS_SECRET: process.env.JWT_ACCESS_SECRET,
  JWT_REFRESH_SECRET: process.env.JWT_REFRESH_SECRET,
  JWT_ACCESS_EXPIRES_IN: process.env.JWT_ACCESS_EXPIRES_IN?.trim() || '15m',
  JWT_REFRESH_EXPIRES_IN: process.env.JWT_REFRESH_EXPIRES_IN?.trim() || '7d',
  CLIENT_URL: FRONTEND_URL,
  ALLOWED_ORIGINS: Object.freeze(
    parseAllowedOrigins(FRONTEND_URL, FRONTEND_URLS)
  ),
  APP_BASE_URL: (process.env.APP_BASE_URL?.trim() || FRONTEND_URL).replace(/\/+$/, ''),
  LOG_LEVEL: process.env.LOG_LEVEL?.trim().toLowerCase() || (process.env.NODE_ENV === 'production' ? 'info' : 'debug'),

  // Rate Limiting
  RATE_LIMIT_GLOBAL_WINDOW_MS: parsePositiveInt(process.env.RATE_LIMIT_GLOBAL_WINDOW_MS, 15 * 60 * 1000),
  RATE_LIMIT_GLOBAL_MAX: parsePositiveInt(
    process.env.RATE_LIMIT_GLOBAL_MAX,
    process.env.NODE_ENV === 'production' ? 1200 : 5000
  ),
  RATE_LIMIT_PUBLIC_WINDOW_MS: parsePositiveInt(process.env.RATE_LIMIT_PUBLIC_WINDOW_MS, 15 * 60 * 1000),
  RATE_LIMIT_PUBLIC_MAX: parsePositiveInt(
    process.env.RATE_LIMIT_PUBLIC_MAX,
    process.env.NODE_ENV === 'production' ? 500 : 2500
  ),
  RATE_LIMIT_AUTH_WINDOW_MS: parsePositiveInt(process.env.RATE_LIMIT_AUTH_WINDOW_MS, 15 * 60 * 1000),
  RATE_LIMIT_AUTH_MAX: parsePositiveInt(
    process.env.RATE_LIMIT_AUTH_MAX,
    process.env.NODE_ENV === 'production' ? 30 : 120
  ),
  RATE_LIMIT_STRICT_AUTH_MAX: parsePositiveInt(process.env.RATE_LIMIT_STRICT_AUTH_MAX, 10),

  // Payment Gateway & Webhook Configuration
  PAYMENT_PROVIDER: process.env.PAYMENT_PROVIDER?.trim().toUpperCase() || 'MOCK_GATEWAY',
  PAYMENT_CURRENCY: process.env.PAYMENT_CURRENCY?.trim().toUpperCase() || 'INR',
  PAYMENT_WEBHOOK_SECRET: process.env.PAYMENT_WEBHOOK_SECRET?.trim() || '',

  // Email Delivery Adapter
  EMAIL_PROVIDER: process.env.EMAIL_PROVIDER?.trim().toUpperCase() || 'MOCK',
  EMAIL_FROM: process.env.EMAIL_FROM?.trim() || 'no-reply@hotelmanagement.local',
  EMAIL_API_URL: process.env.EMAIL_API_URL?.trim() || '',
  EMAIL_API_KEY: process.env.EMAIL_API_KEY?.trim() || '',
  EMAIL_TIMEOUT_MS: parsePositiveInt(process.env.EMAIL_TIMEOUT_MS, 5000),

  // SMS Delivery Adapter
  SMS_PROVIDER: process.env.SMS_PROVIDER?.trim().toUpperCase() || 'MOCK',
  SMS_FROM: process.env.SMS_FROM?.trim() || 'HOTELAPP',
  SMS_API_URL: process.env.SMS_API_URL?.trim() || '',
  SMS_API_KEY: process.env.SMS_API_KEY?.trim() || '',
  SMS_API_SECRET: process.env.SMS_API_SECRET?.trim() || '',
  SMS_TIMEOUT_MS: parsePositiveInt(process.env.SMS_TIMEOUT_MS, 5000),

  SUPER_ADMIN_NAME: process.env.SUPER_ADMIN_NAME?.trim() || 'Platform Super Admin',
  SUPER_ADMIN_EMAIL: process.env.SUPER_ADMIN_EMAIL?.trim().toLowerCase() || 'superadmin@hotelmanagement.local',
  SUPER_ADMIN_PASSWORD: process.env.SUPER_ADMIN_PASSWORD || '',
  SUPER_ADMIN_PHONE: process.env.SUPER_ADMIN_PHONE?.trim() || '+910000000000',
});
