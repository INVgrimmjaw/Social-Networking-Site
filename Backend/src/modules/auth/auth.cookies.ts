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

export const setauthcookie = (res: Response, tokens: AuthTokens) => {
  res.cookie('accessToken', tokens.accessToken, { ...accessCookie, maxAge: env.accessTokenTtlMs });
  res.cookie('refreshToken', tokens.refreshToken, { ...refreshCookie, maxAge: env.refreshTokenTtlMs });
};

export const clearauthcookie = (res: Response) => {
  res.clearCookie('accessToken', accessCookie);
  res.clearCookie('refreshToken', refreshCookie);
};
