import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

/**
 * Generates a short-lived JWT access token containing identity and account type.
 */
export function generateAccessToken(user) {
  const payload = {
    sub: user._id.toString(),
    accountType: user.accountType,
  };

  return jwt.sign(payload, env.JWT_ACCESS_SECRET, {
    expiresIn: env.JWT_ACCESS_EXPIRES_IN,
  });
}

/**
 * Generates a JWT refresh token with a unique jti and token family identifier.
 */
export function generateRefreshToken(user, familyId = crypto.randomUUID()) {
  const jti = crypto.randomUUID();
  const payload = {
    sub: user._id.toString(),
    jti,
    familyId,
    type: 'refresh',
  };

  const token = jwt.sign(payload, env.JWT_REFRESH_SECRET, {
    expiresIn: env.JWT_REFRESH_EXPIRES_IN,
  });

  const decoded = jwt.decode(token);
  const expiresAt = decoded?.exp ? new Date(decoded.exp * 1000) : new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

  return { token, familyId, expiresAt };
}

export function verifyAccessToken(token) {
  return jwt.verify(token, env.JWT_ACCESS_SECRET);
}

export function verifyRefreshToken(token) {
  return jwt.verify(token, env.JWT_REFRESH_SECRET);
}

/**
 * Hashes opaque or JWT tokens with SHA-256 before persisting to the database.
 */
export function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function generateRandomResetToken() {
  return crypto.randomBytes(32).toString('hex');
}
