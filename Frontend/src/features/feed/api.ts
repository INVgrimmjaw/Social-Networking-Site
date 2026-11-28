import { apiRequest } from '../../shared/api/client';
import type { Post } from '../posts';

// Mirrors PostPage in Backend/src/modules/posts/posts.types.ts.
export type FeedPage = { posts: Post[]; nextCursor: string | null };

// The only place the feed feature talks to the backend.
export const feedApi = {
  getPage: ({ limit, cursor }: { limit: number; cursor?: string | null }) => {
    const params = new URLSearchParams({ limit: String(limit) });
    if (cursor) params.set('cursor', cursor);
    return apiRequest<FeedPage>(`/feed?${params}`);
  },
};
