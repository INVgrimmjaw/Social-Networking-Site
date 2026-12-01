import { apiRequest } from '../../shared/api/client';
import type { UserSummary } from './types';

// The only place the users feature talks to the backend.
export const usersApi = {
  // People whose name or username contains `text`. Never includes the logged-in user.
  search: async ({ text, limit = 10 }: { text: string; limit?: number }): Promise<UserSummary[]> => {
    const params = new URLSearchParams({ q: text, limit: String(limit) });
    const { users } = await apiRequest<{ users: UserSummary[] }>(`/users?${params}`);
    return users;
  },

  // Makes an image the logged-in user uploaded (imagesApi.upload) their profile photo.
  setMyImage: (imageId: string) =>
    apiRequest<{ user: UserSummary }>('/users/me/image', { method: 'PUT', body: { imageId } }).then((data) => data.user),

  removeMyImage: () =>
    apiRequest<{ user: UserSummary }>('/users/me/image', { method: 'DELETE' }).then((data) => data.user),
};
