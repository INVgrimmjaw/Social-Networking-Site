import { apiRequest } from '../../shared/api/client';
import type { LoginInput, RegisterInput, User } from './types';

// The only place the auth feature talks to the backend.
export const authApi = {
  register: (input: RegisterInput) =>
    apiRequest<{ user: User }>('/auth/register', { method: 'POST', body: input, skipRefresh: true }).then((data) => data.user),

  login: (input: LoginInput) =>
    apiRequest<{ user: User }>('/auth/login', { method: 'POST', body: input, skipRefresh: true }).then((data) => data.user),

  logout: () => apiRequest<null>('/auth/logout', { method: 'POST', skipRefresh: true }),

  me: () => apiRequest<{ user: User }>('/auth/me').then((data) => data.user),
};
