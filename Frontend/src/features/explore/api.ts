import { apiRequest } from '../../shared/api/client';
import type { Post } from '../posts';
import type { SearchScope } from './scopes';

// Mirrors PostPage in Backend/src/modules/posts/posts.types.ts.
export type SearchResultsPage = { posts: Post[]; nextCursor: string | null };

// The only place the explore feature talks to the backend.
export const exploreApi = {
  search: ({ text, scope, limit, cursor }: { text: string; scope: SearchScope; limit: number; cursor?: string | null }) => {
    const params = new URLSearchParams({ q: text, by: scope, limit: String(limit) });
    if (cursor) params.set('cursor', cursor);
    return apiRequest<SearchResultsPage>(`/explore?${params}`);
  },
};
