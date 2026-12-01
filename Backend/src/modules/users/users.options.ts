import type { RateLimit } from '../../shared/http/rateLimit';

// Limits for a profile. The frontend mirrors them in Frontend/src/features/users/options.ts.
export const ABOUT_MAX_LENGTH = 500;
export const LOCATION_MAX_LENGTH = 100;

// Per logged-in user. People search runs as you type (after a short pause), so it allows a lot.
export const USER_RATE_LIMITS = {
  search: { name: 'users-search', max: 120, windowMs: 60_000, key: 'user' },
  edit: { name: 'users-edit', max: 60, windowMs: 60 * 60_000, key: 'user' },
} satisfies Record<string, RateLimit>;
