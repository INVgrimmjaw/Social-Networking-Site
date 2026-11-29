import { apiRequest } from '../../shared/api/client';
import type { AuthProviders, LoginInput, RegisterInput, User } from './types';

// The only place the auth feature talks to the backend.
export const authApi = {
  register: (input: RegisterInput) =>
    apiRequest<{ user: User }>('/auth/register', { method: 'POST', body: input, skipRefresh: true }).then((data) => data.user),

  login: (input: LoginInput) =>
    apiRequest<{ user: User }>('/auth/login', { method: 'POST', body: input, skipRefresh: true }).then((data) => data.user),

  // credential is the ID token Google's sign-in button returns.
  loginWithGoogle: (credential: string) =>
    apiRequest<{ user: User }>('/auth/google', { method: 'POST', body: { credential }, skipRefresh: true }).then((data) => data.user),

  providers: () => apiRequest<AuthProviders>('/auth/providers', { skipRefresh: true }),

  logout: () => apiRequest<null>('/auth/logout', { method: 'POST', skipRefresh: true }),

  me: () => apiRequest<{ user: User }>('/auth/me').then((data) => data.user),
};
