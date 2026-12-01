import { apiRequest } from '../../shared/api/client';
import type { FollowState, UserSummary } from '../users';

// Mirrors FollowRequest in Backend/src/modules/follows/follows.types.ts.
export type FollowRequest = { requester: UserSummary; requestedAt: string };

const userPath = (userId: string) => encodeURIComponent(userId);

// The only place the follows feature talks to the backend.
export const followsApi = {
  // Asks to follow. Resolves with the new state: 'requested', or 'following' if they had already accepted.
  follow: (userId: string) =>
    apiRequest<{ state: FollowState }>(`/follows/${userPath(userId)}`, { method: 'POST' }).then((data) => data.state),

  // Unfollows, or takes back a request.
  unfollow: (userId: string) => apiRequest<{ state: FollowState }>(`/follows/${userPath(userId)}`, { method: 'DELETE' }),

  // Requests waiting for you to accept or deny, newest first.
  listRequests: () => apiRequest<{ requests: FollowRequest[] }>('/follows/requests').then((data) => data.requests),

  accept: (userId: string) => apiRequest<null>(`/follows/requests/${userPath(userId)}/accept`, { method: 'POST' }),

  deny: (userId: string) => apiRequest<null>(`/follows/requests/${userPath(userId)}/deny`, { method: 'POST' }),
};
