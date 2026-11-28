import { apiRequest } from '../../shared/api/client';
import type { CreatePostInput, Post } from './types';

// The only place the posts feature talks to the backend.
export const postsApi = {
  create: (input: CreatePostInput) =>
    apiRequest<{ post: Post }>('/posts', { method: 'POST', body: input }).then((data) => data.post),
};
