import { createHash, randomUUID } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { env } from '../../config/env';

export type AuthTokens = { accessToken: string; refreshToken: string };

// A short-lived token proving who the user is (subject = userId); checked on every request without
// touching the database. Lasts ACCESS_TOKEN_EXPIRY.
export const generateAccessToken = (userId: string): string =>
  jwt.sign({}, env.accessTokenSecret, {
    subject: userId,
    expiresIn: env.accessTokenTtlMs / 1000,
  });

// jwtid makes every refresh token unique, even two issued in the same second.
export const generateRefreshToken = (userId: string): string =>
  jwt.sign({}, env.refreshTokenSecret, {
    subject: userId,
    jwtid: randomUUID(),
    expiresIn: env.refreshTokenTtlMs / 1000,
  });

const readUserId = (token: string, secret: string): string | null => {
  try {
    const payload = jwt.verify(token, secret, { algorithms: ['HS256'] });
    return typeof payload === 'object' && typeof payload.sub === 'string' ? payload.sub : null;
  } catch {
    return null;
  }
};

// Both return the token's userId, or null if the token is invalid, tampered with or expired.
export const verifyAccessToken = (token: string): string | null => readUserId(token, env.accessTokenSecret);
export const verifyRefreshToken = (token: string): string | null => readUserId(token, env.refreshTokenSecret);

// Refresh tokens are stored hashed, so someone reading the database can't log in with them.
export const hashToken = (token: string): string => createHash('sha256').update(token).digest('hex');
