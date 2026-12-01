import type { RequestHandler } from 'express';

// One line per API request when it finishes: time, method, path (no query string, which can hold
// search words), status, duration, and the user if logged in. Slow requests are marked so they stand out.
const SLOW_MS = 500;

// Mounted on /api in app.ts when LOG_REQUESTS is on (the default in production).
export const requestLog: RequestHandler = (req, res, next) => {
  const start = process.hrtime.bigint();
  res.on('finish', () => {
    const ms = Number(process.hrtime.bigint() - start) / 1e6;
    const path = req.originalUrl.split('?')[0];
    const who = req.user ? ` user=${req.user.userId}` : '';
    const slow = ms >= SLOW_MS ? ' SLOW' : '';
    console.log(`${new Date().toISOString()} ${req.method} ${path} ${res.statusCode} ${ms.toFixed(0)}ms${who}${slow}`);
  });
  next();
};
