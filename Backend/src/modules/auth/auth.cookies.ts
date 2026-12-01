import type { CookieOptions, Response } from 'express';
import { env } from '../../config/env';
import { AUTH_BASE_PATH } from './auth.constants';
import type { AuthTokens } from './auth.tokens';

const baseOptions: CookieOptions = {
  httpOnly: true, // page scripts can't read the tokens
  secure: env.isProduction, // HTTPS-only in production; plain http works on localhost
  sameSite: 'lax', // not sent with cross-site POSTs, which blocks CSRF
};
const accessCookie: CookieOptions = { ...baseOptions, path: '/' };
// Only the auth routes (refresh and logout) need the refresh token.
const refreshCookie: CookieOptions = { ...baseOptions, path: AUTH_BASE_PATH };

// Puts a new token pair in the browser. Each cookie expires when its token does.
export const setAuthCookies = (res: Response, tokens: AuthTokens) => {
  res.cookie('accessToken', tokens.accessToken, { ...accessCookie, maxAge: env.accessTokenTtlMs });
  res.cookie('refreshToken', tokens.refreshToken, { ...refreshCookie, maxAge: env.refreshTokenTtlMs });
};

// Removes both cookies (logout, or a refresh token that no longer works). The options must match the
// ones they were set with, or the browser keeps them.
export const clearAuthCookies = (res: Response) => {
  res.clearCookie('accessToken', accessCookie);
  res.clearCookie('refreshToken', refreshCookie);
};
