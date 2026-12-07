import type { Request, RequestHandler } from 'express';
import { env } from '../../config/env';
import { ApiError } from './ApiError';

// One limit: at most `max` requests per `windowMs` for each key (an address, or a logged-in user).
export type RateLimit = {
  name: string; // keeps each limit's counts apart
  max: number;
  windowMs: number;
  key: 'ip' | 'user'; // 'user' needs requireAuth before it; falls back to the address
};

type Window = { count: number; resetAt: number };

// Counts live in this process's memory. That's right for one server; with several servers behind a load
// balancer each would count separately, so move the counts to a shared store (such as Redis) then.
const windows = new Map<string, Window>();

// Forget finished windows now and then, so memory stays small. unref() lets the process exit regardless.
setInterval(() => {
  const now = Date.now();
  for (const [key, window] of windows) if (window.resetAt <= now) windows.delete(key);
}, 60_000).unref();

const keyOf = (req: Request, limit: RateLimit) =>
  `${limit.name}:${limit.key === 'user' && req.user ? `u:${req.user.userId}` : `ip:${req.ip}`}`;

// How long to wait, rounded up: "5 minutes" under an hour, "3 hours" from an hour on.
const waitText = (ms: number) => {
  const minutes = Math.max(1, Math.ceil(ms / 60_000));
  if (minutes < 60) return `${minutes} minute${minutes === 1 ? '' : 's'}`;
  const hours = Math.ceil(minutes / 60);
  return `${hours} hour${hours === 1 ? '' : 's'}`;
};

// Refuses with 429 once a key goes over its limit, saying when to try again (and a Retry-After header).
export const rateLimit = (limit: RateLimit): RequestHandler => {
  if (!env.rateLimits) return (_req, _res, next) => next();
  return (req, res, next) => {
    const now = Date.now();
    const key = keyOf(req, limit);
    let window = windows.get(key);
    if (!window || window.resetAt <= now) {
      window = { count: 0, resetAt: now + limit.windowMs };
      windows.set(key, window);
    }
    window.count++;
    if (window.count > limit.max) {
      const waitMs = window.resetAt - now;
      res.setHeader('Retry-After', String(Math.ceil(waitMs / 1000)));
      throw new ApiError(429, `Too many requests. Please try again in ${waitText(waitMs)}.`);
    }
    next();
  };
};
