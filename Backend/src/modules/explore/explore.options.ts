import type { RateLimit } from '../../shared/http/rateLimit';
import type { PostSearchField } from '../posts';

// The "search in" choices on the Explore page, and the parts of a post each one looks in
// (see PostSearchField in modules/posts/posts.types.ts).
// To add a choice, add it to both lists below (TypeScript points out one missing from the second)
// and to Frontend/src/features/explore/scopes.ts.
export const SEARCH_SCOPES = ['all', 'company', 'user', 'words'] as const;

export type SearchScope = (typeof SEARCH_SCOPES)[number];

export const FIELDS_BY_SCOPE: Record<SearchScope, PostSearchField[]> = {
  all: ['company', 'author', 'content'],
  company: ['company'],
  user: ['author'],
  words: ['content'],
};

// Per logged-in user. A search is one of the heavier queries, so it's capped well above normal browsing.
export const EXPLORE_RATE_LIMITS = {
  search: { name: 'explore-search', max: 120, windowMs: 60_000, key: 'user' },
} satisfies Record<string, RateLimit>;
