import type { RateLimit } from '../../shared/http/rateLimit';

// The longest message the Contact box takes. The frontend mirrors it in Frontend/src/features/contact/options.ts.
export const CONTACT_MESSAGE_MAX_LENGTH = 2000;

// Every contact email has this subject, so they're easy to find and filter in your inbox.
export const CONTACT_EMAIL_SUBJECT = 'New message from the InspyreX Contact box';

// Per address, because visitors who aren't logged in can send too. Each message lands in your inbox:
// plenty for real people (even several sharing one address), too few for a script to flood it.
export const CONTACT_RATE_LIMITS = {
  send: { name: 'contact-send', max: 10, windowMs: 60 * 60_000, key: 'ip' },
} satisfies Record<string, RateLimit>;
