import type { RateLimit } from '../../shared/http/rateLimit';

// The longest message the Contact box takes. The frontend mirrors it in Frontend/src/features/contact/options.ts.
export const CONTACT_MESSAGE_MAX_LENGTH = 2000;

// Every contact email has this subject, so they're easy to find and filter in your inbox.
export const CONTACT_EMAIL_SUBJECT = 'New message from the InspyreX Contact box';

// Each message lands in your inbox, so each logged-in user can send 5 a day (24 hours from their first).
export const CONTACT_RATE_LIMITS = {
  send: { name: 'contact-send', max: 5, windowMs: 24 * 60 * 60_000, key: 'user' },
} satisfies Record<string, RateLimit>;
