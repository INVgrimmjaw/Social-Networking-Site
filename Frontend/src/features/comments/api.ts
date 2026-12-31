import { apiRequest } from '../../shared/api/client';
import type { Comment, CommentLikeResult, CommentPage } from './types';

// The only place the comments feature talks to the backend. Everything here needs a login.
export const commentsApi = {
  list: ({ postId, limit, cursor }: { postId: string; limit: number; cursor?: string | null }) => {
    const params = new URLSearchParams({ postId, limit: String(limit) });
    if (cursor) params.set('cursor', cursor);
    return apiRequest<CommentPage>(`/comments?${params}`);
  },

  create: (postId: string, body: string) =>
    apiRequest<{ comment: Comment }>('/comments', { method: 'POST', body: { postId, body } }).then((data) => data.comment),

  // Only the person who wrote a comment can delete it.
  remove: (commentId: string) => apiRequest<null>(`/comments/${commentId}`, { method: 'DELETE' }),

  like: (commentId: string) => apiRequest<CommentLikeResult>(`/comments/${commentId}/like`, { method: 'POST' }),
  unlike: (commentId: string) => apiRequest<CommentLikeResult>(`/comments/${commentId}/like`, { method: 'DELETE' }),
};
