import type { CookieOptions, Response } from 'express';
import { env } from '../../config/env';
import type { AuthTokens } from './jwt';

const baseOptions: CookieOptions = {
  httpOnly: true, // page scripts can't read the tokens
  secure: env.isProduction, // HTTPS-only in production; plain http works on localhost
  sameSite: 'lax', // not sent with cross-site POSTs, which blocks CSRF
};
const accessCookie: CookieOptions = { ...baseOptions, path: '/' };
// Only the /api/auth routes (refresh and logout) need the refresh token.
const refreshCookie: CookieOptions = { ...baseOptions, path: '/api/auth' };

export const setauthcookie = (res: Response, tokens: AuthTokens) => {
  res.cookie('accessToken', tokens.accessToken, { ...accessCookie, maxAge: env.accessTokenTtlMs });
  res.cookie('refreshToken', tokens.refreshToken, { ...refreshCookie, maxAge: env.refreshTokenTtlMs });
};

export const clearauthcookie = (res: Response) => {
  res.clearCookie('accessToken', accessCookie);
  res.clearCookie('refreshToken', refreshCookie);
};
