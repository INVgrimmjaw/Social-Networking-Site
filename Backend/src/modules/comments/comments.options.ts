import type { RateLimit } from '../../shared/http/rateLimit';

// The longest comment, in characters. The frontend mirrors it in Frontend/src/features/comments/options.ts.
export const COMMENT_MAX_LENGTH = 1000;

// How much of a new comment its notification to the story's author shows, in characters.
export const NOTIFICATION_PREVIEW_LENGTH = 140;

// Comments loaded at a time under a post (newest first), and the most one request may ask for.
export const COMMENT_PAGE = { size: 20, max: 50 };

// Per logged-in user. Writing is capped well above a lively conversation; liking like cheering.
export const COMMENT_RATE_LIMITS = {
  create: { name: 'comments-create', max: 60, windowMs: 60 * 60_000, key: 'user' },
  like: { name: 'comments-like', max: 300, windowMs: 60 * 60_000, key: 'user' },
  delete: { name: 'comments-delete', max: 120, windowMs: 60 * 60_000, key: 'user' },
} satisfies Record<string, RateLimit>;
