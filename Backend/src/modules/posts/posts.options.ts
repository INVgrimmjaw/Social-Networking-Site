import type { RateLimit } from '../../shared/http/rateLimit';

// The allowed values for a post's hiring method. Edit the list here: values are stored
// as plain text, so adding or removing one needs no database migration.
// Removing a value only stops new posts from using it; existing posts keep theirs.

export const HIRING_METHODS = [
  'referral',
  'campus_placement',
  'off_campus',
  'recruiter_reached_out',
  'internship_conversion',
  'other',
] as const;

// Choosing this one asks the author to say what it was ("Please specify"); posts show their words instead.
export const OTHER_HIRING_METHOD = 'other';
export const HIRING_METHOD_OTHER_MAX_LENGTH = 50;

// The story section: the author's whole story in their own words. Words are what users see counted;
// the character cap only stops one giant "word" from getting around the word limit.
// The frontend mirrors both in Frontend/src/features/posts/options.ts.
export const STORY_MAX_WORDS = 2000;
export const STORY_MAX_CHARACTERS = 20_000;

// How many images one post can have. The frontend mirrors it in Frontend/src/features/posts/options.ts.
export const POST_IMAGE_LIMIT = 4;

// Per logged-in user. Far above anyone sharing their own stories, low enough to stop a spam script.
// cheer: cheering and taking cheers back count together. Plenty for reading a long feed, not for a script.
export const POST_RATE_LIMITS = {
  create: { name: 'posts-create', max: 30, windowMs: 60 * 60_000, key: 'user' },
  cheer: { name: 'posts-cheer', max: 300, windowMs: 60 * 60_000, key: 'user' },
} satisfies Record<string, RateLimit>;
