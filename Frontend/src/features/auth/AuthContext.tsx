import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { onSessionExpired } from '../../shared/api/client';
import { authApi } from './api';
import type { LoginInput, RegisterInput, SignupStarted, User } from './types';
import { preloadAuthProviders } from './useAuthProviders';

type AuthContextValue = {
  user: User | null;
  // 'loading' until we know whether the browser already has a session.
  status: 'loading' | 'ready';
  login: (input: LoginInput) => Promise<void>;
  loginWithGoogle: (credential: string) => Promise<void>;
  // Step 1 of signing up: emails a code. Nobody is logged in yet.
  register: (input: RegisterInput) => Promise<SignupStarted>;
  // Step 2: the code from the email. Creates the account and logs the new user in.
  verifySignup: (signupId: string, code: string) => Promise<void>;
  logout: () => Promise<void>;
  // Applies changes the server has confirmed, such as a new profile photo, to the logged-in user.
  updateUser: (changes: Partial<User>) => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);

// Holds the logged-in user for the whole app. On start it asks the backend who's logged in (/auth/me);
// `status` stays 'loading' until it knows, and the route guards show a spinner meanwhile.
// If the session expires later (the refresh fails), the user is logged out.
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready'>('loading');

  useEffect(() => {
    onSessionExpired(() => setUser(null));
    authApi
      .me()
      .then(setUser)
      .catch(() => {
        setUser(null);
        // A visitor may be about to log in or sign up: have those pages' options ready.
        void preloadAuthProviders();
      })
      .finally(() => setStatus('ready'));
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      status,
      login: async (input) => setUser(await authApi.login(input)),
      loginWithGoogle: async (credential) => setUser(await authApi.loginWithGoogle(credential)),
      register: (input) => authApi.register(input),
      verifySignup: async (signupId, code) => setUser(await authApi.verifySignup(signupId, code)),
      // Log out locally even if the server can't be reached.
      logout: async () => {
        await authApi.logout().catch(() => {});
        setUser(null);
      },
      updateUser: (changes) => setUser((current) => (current ? { ...current, ...changes } : current)),
    }),
    [user, status],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// The logged-in user and the login/logout actions, from any component inside AuthProvider.
export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside <AuthProvider>');
  return context;
}
