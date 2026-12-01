import { apiRequest } from '../../shared/api/client';
import type { Post } from '../posts';

// Mirrors PostPage in Backend/src/modules/posts/posts.types.ts.
export type StoryPage = { posts: Post[]; nextCursor: string | null };

// The only place the stories feature talks to the backend. No login needed: it only ever returns
// anonymous stories (GET /api/feed/public).
export const storiesApi = {
  getPublicPage: ({ limit, cursor }: { limit: number; cursor?: string | null }) => {
    const params = new URLSearchParams({ limit: String(limit) });
    if (cursor) params.set('cursor', cursor);
    return apiRequest<StoryPage>(`/feed/public?${params}`, { skipRefresh: true });
  },
};
