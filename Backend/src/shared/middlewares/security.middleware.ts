import type { RequestHandler } from 'express';
import { env } from '../../config/env';

// Standard protective headers on every response:
// - nosniff: browsers must trust the Content-Type we send (an upload can't be run as a script);
// - no framing: other sites can't put InspyreX in an invisible frame to trick clicks;
// - referrer: other sites only learn our domain, never full page addresses;
// - HSTS (production only): browsers use HTTPS for a year once they've seen the site over HTTPS.
// A Content-Security-Policy isn't set here: it would have to allow Google sign-in's scripts and frames,
// so add it together with a test of that sign-in.
export const securityHeaders: RequestHandler = (_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups'); // Google sign-in opens a popup
  if (env.isProduction) res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  next();
};
