import { apiRequest } from '../../shared/api/client';
import type { PersonResult, ProfileChanges, UserProfile, UserSummary } from './types';

// The only place the users feature talks to the backend.
export const usersApi = {
  // People whose name or username contains `text`, and whether you can message each. Never includes you.
  search: async ({ text, limit = 10 }: { text: string; limit?: number }): Promise<PersonResult[]> => {
    const params = new URLSearchParams({ q: text, limit: String(limit) });
    const { users } = await apiRequest<{ users: PersonResult[] }>(`/users?${params}`);
    return users;
  },

  getProfile: (username: string) =>
    apiRequest<{ user: UserProfile }>(`/users/${encodeURIComponent(username)}`).then((data) => data.user),

  // Edits the logged-in user's own name, about or location. Returns their updated profile.
  updateMe: (changes: ProfileChanges) =>
    apiRequest<{ user: UserProfile }>('/users/me', { method: 'PATCH', body: changes }).then((data) => data.user),

  // Makes an image the logged-in user uploaded (imagesApi.upload) their profile photo.
  setMyImage: (imageId: string) =>
    apiRequest<{ user: UserSummary }>('/users/me/image', { method: 'PUT', body: { imageId } }).then((data) => data.user),

  removeMyImage: () =>
    apiRequest<{ user: UserSummary }>('/users/me/image', { method: 'DELETE' }).then((data) => data.user),
};
