import { apiRequest } from '../../shared/api/client';
import type { AuthProviders, GoogleLoginResult, LoginInput, RegisterInput, SignupStarted, User } from './types';

// The only place the auth feature talks to the backend.
export const authApi = {
  // Signing up is two steps: register emails a code, verifySignup checks it and creates the account.
  register: (input: RegisterInput) =>
    apiRequest<SignupStarted>('/auth/register', { method: 'POST', body: input, skipRefresh: true }),

  verifySignup: (signupId: string, code: string) =>
    apiRequest<{ user: User }>('/auth/register/verify', { method: 'POST', body: { signupId, code }, skipRefresh: true }).then(
      (data) => data.user,
    ),

  resendSignupCode: (signupId: string) =>
    apiRequest<{ resendAfterSeconds: number }>('/auth/register/resend', { method: 'POST', body: { signupId }, skipRefresh: true }),

  login: (input: LoginInput) =>
    apiRequest<{ user: User }>('/auth/login', { method: 'POST', body: input, skipRefresh: true }).then((data) => data.user),

  // credential is the ID token Google's sign-in button returns. A first-time Google user gets { newAccount }
  // and picks a username; signUpWithGoogle then sends the same credential with it.
  loginWithGoogle: (credential: string) =>
    apiRequest<GoogleLoginResult>('/auth/google', { method: 'POST', body: { credential }, skipRefresh: true }),

  signUpWithGoogle: (credential: string, username: string) =>
    apiRequest<{ user: User }>('/auth/google/signup', { method: 'POST', body: { credential, username }, skipRefresh: true }).then(
      (data) => data.user,
    ),

  providers: () => apiRequest<AuthProviders>('/auth/providers', { skipRefresh: true }),

  logout: () => apiRequest<null>('/auth/logout', { method: 'POST', skipRefresh: true }),

  me: () => apiRequest<{ user: User }>('/auth/me').then((data) => data.user),
};
