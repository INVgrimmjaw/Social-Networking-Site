import type { RateLimit } from '../../shared/http/rateLimit';

// Limits per visitor address. Generous enough for many people behind one network (a campus, an office),
// tight enough to stop password guessing and mass sign-ups.
export const AUTH_RATE_LIMITS = {
  // Log in, sign up (and its code steps) and Google sign-in (and its username step) together.
  signIn: { name: 'auth-sign-in', max: 30, windowMs: 15 * 60_000, key: 'ip' },
  // The app renews a session about once per access-token lifetime per open tab.
  refresh: { name: 'auth-refresh', max: 300, windowMs: 15 * 60_000, key: 'ip' },
} satisfies Record<string, RateLimit>;

// Signing up with an email and password: the account is created once the code emailed to that address is
// entered (auth.signup.ts). The frontend mirrors codeDigits in Frontend/src/features/auth/options.ts.
export const SIGNUP_CODE = {
  codeDigits: 6,
  // How long a code works after it's emailed, and how long a whole sign-up can take.
  codeTtlMs: 10 * 60_000,
  signupTtlMs: 60 * 60_000,
  // Wrong codes allowed before the code stops working and a new one has to be sent.
  maxAttempts: 5,
  // The wait before another code can be sent, and how many codes one sign-up can be sent in all.
  resendAfterMs: 60_000,
  maxCodes: 5,
  // Unfinished sign-ups one email address can have at once, so nobody can flood someone's inbox with codes.
  maxOpenSignupsPerEmail: 3,
};

// The email with the code. The code is in the subject too, so it shows in the phone's notification.
export const signupCodeEmail = (code: string) => ({
  subject: `${code} is your InspyreX code`,
  text: [
    'Your InspyreX sign-up code is:',
    '',
    code,
    '',
    `It works for ${SIGNUP_CODE.codeTtlMs / 60_000} minutes. Enter it on the sign-up page to create your account.`,
    '',
    "If you didn't sign up for InspyreX, you can ignore this email. No account is made without this code.",
  ].join('\n'),
});
