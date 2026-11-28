import type { RequestHandler } from 'express';
import { ApiError } from '../../shared/http/ApiError';
import { verifyAccessToken } from './auth.tokens';

// Lets the request through only with a valid access token, taken from the accessToken
// cookie or an "Authorization: Bearer <token>" header, and sets req.user.
export const requireAuth: RequestHandler = (req, _res, next) => {
  const header = req.headers.authorization;
  const token: string | undefined =
    req.cookies?.accessToken ?? (header?.startsWith('Bearer ') ? header.slice('Bearer '.length) : undefined);

  const userId = token ? verifyAccessToken(token) : null;
  if (!userId) {
    throw new ApiError(401, 'You need to log in');
  }
  req.user = { userId };
  next();
};
