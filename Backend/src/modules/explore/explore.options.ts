import type { RateLimit } from '../../shared/http/rateLimit';
import type { PostSearchField } from '../posts';

// The "search in" choices on the Explore page that find stories, and the parts of a post each one looks in
// (see PostSearchField in modules/posts/posts.types.ts). Its People choice finds accounts instead, with the
// users module's search (GET /api/users), so people who haven't posted show up too.
// To add a choice, add it to both lists below (TypeScript points out one missing from the second)
// and to Frontend/src/features/explore/scopes.ts.
export const SEARCH_SCOPES = ['all', 'company'] as const;

export type SearchScope = (typeof SEARCH_SCOPES)[number];

// All also looks in what posts say (content), so words in a story are found there.
export const FIELDS_BY_SCOPE: Record<SearchScope, PostSearchField[]> = {
  all: ['company', 'author', 'content'],
  company: ['company'],
};

// Per logged-in user. A search is one of the heavier queries, so it's capped well above normal browsing.
export const EXPLORE_RATE_LIMITS = {
  search: { name: 'explore-search', max: 120, windowMs: 60_000, key: 'user' },
} satisfies Record<string, RateLimit>;
