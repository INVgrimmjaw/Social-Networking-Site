import { apiRequest } from '../../shared/api/client';
import type { CheerResult, CreatePostInput, Post } from './types';

// The only place the posts feature talks to the backend.
export const postsApi = {
  create: (input: CreatePostInput) =>
    apiRequest<{ post: Post }>('/posts', { method: 'POST', body: input }).then((data) => data.post),
  // Cheering needs a login. Each user cheers a post once; both calls return the post's cheers afterwards.
  cheer: (postId: string) => apiRequest<CheerResult>(`/posts/${postId}/cheer`, { method: 'POST' }),
  uncheer: (postId: string) => apiRequest<CheerResult>(`/posts/${postId}/cheer`, { method: 'DELETE' }),
};
