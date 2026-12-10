import { z } from 'zod';
import { SEARCH_SCOPES } from './explore.options';

// GET /api/explore?q=…&by=…: the search text, where to look (see SEARCH_SCOPES), and paging like the feed.
// A missing or unknown `by` searches everything, the same as the page does with one in its address. So a page
// opened before a deploy, still asking for a choice that no longer exists (such as the old by=user), gets results.
export const exploreQuerySchema = z.object({
  q: z
    .string({ error: 'Type something to search for' })
    .trim()
    .min(1, 'Type something to search for')
    .max(100, 'Search text must be at most 100 characters'),
  by: z.enum(SEARCH_SCOPES).catch('all'),
  limit: z.coerce
    .number({ error: 'limit must be a number' })
    .int('limit must be a whole number')
    .min(1, 'limit must be between 1 and 50')
    .max(50, 'limit must be between 1 and 50')
    .default(20),
  cursor: z.uuid('cursor must be the nextCursor value from the previous page').optional(),
});

export type ExploreQuery = z.output<typeof exploreQuerySchema>;
