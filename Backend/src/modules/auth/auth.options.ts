import type { RateLimit } from '../../shared/http/rateLimit';

// Limits per visitor address. Generous enough for many people behind one network (a campus, an office),
// tight enough to stop password guessing and mass sign-ups.
export const AUTH_RATE_LIMITS = {
  // Log in, sign up and Google sign-in together.
  signIn: { name: 'auth-sign-in', max: 30, windowMs: 15 * 60_000, key: 'ip' },
  // The app renews a session about once per access-token lifetime per open tab.
  refresh: { name: 'auth-refresh', max: 300, windowMs: 15 * 60_000, key: 'ip' },
} satisfies Record<string, RateLimit>;
