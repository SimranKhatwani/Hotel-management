import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const BASE_REQUIRED_VARS = ['PORT', 'NODE_ENV', 'MONGODB_URI', 'CLIENT_URL'];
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
  MONGODB_URI: process.env.MONGODB_URI.trim(),
  MONGODB_DB_NAME: process.env.MONGODB_DB_NAME?.trim() || 'hotel_management_saas',
  JWT_ACCESS_SECRET: process.env.JWT_ACCESS_SECRET,
  JWT_REFRESH_SECRET: process.env.JWT_REFRESH_SECRET,
  JWT_ACCESS_EXPIRES_IN: process.env.JWT_ACCESS_EXPIRES_IN?.trim() || '15m',
  JWT_REFRESH_EXPIRES_IN: process.env.JWT_REFRESH_EXPIRES_IN?.trim() || '7d',
  CLIENT_URL: process.env.CLIENT_URL.trim(),
  SUPER_ADMIN_NAME: process.env.SUPER_ADMIN_NAME?.trim() || 'Platform Super Admin',
  SUPER_ADMIN_EMAIL: process.env.SUPER_ADMIN_EMAIL?.trim().toLowerCase() || 'superadmin@hotelmanagement.local',
  SUPER_ADMIN_PASSWORD: process.env.SUPER_ADMIN_PASSWORD || '',
  SUPER_ADMIN_PHONE: process.env.SUPER_ADMIN_PHONE?.trim() || '+910000000000',
});
