import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { onSessionExpired } from '../../shared/api/client';
import { authApi } from './api';
import type { GoogleNewAccount, LoginInput, RegisterInput, SignupStarted, User } from './types';
import { preloadAuthProviders } from './useAuthProviders';

// A first-time Google sign-in waiting for a username: the account Google says it is, and its ID token (kept in
// memory only, never stored), which is sent again with the chosen username.
export type PendingGoogleSignup = GoogleNewAccount & { credential: string };

type AuthContextValue = {
  user: User | null;
  // 'loading' until we know whether the browser already has a session.
  status: 'loading' | 'ready';
  login: (input: LoginInput) => Promise<void>;
  // Logs in, or for a first-time Google user sets googleSignup so the page asks for a username.
  loginWithGoogle: (credential: string) => Promise<void>;
  googleSignup: PendingGoogleSignup | null;
  // Creates the account with the chosen username and logs the new user in.
  finishGoogleSignup: (username: string) => Promise<void>;
  cancelGoogleSignup: () => void;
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
  const [googleSignup, setGoogleSignup] = useState<PendingGoogleSignup | null>(null);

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
      loginWithGoogle: async (credential) => {
        const result = await authApi.loginWithGoogle(credential);
        if ('user' in result) setUser(result.user);
        else setGoogleSignup({ ...result.newAccount, credential });
      },
      googleSignup,
      finishGoogleSignup: async (username) => {
        if (!googleSignup) return;
        setUser(await authApi.signUpWithGoogle(googleSignup.credential, username));
        setGoogleSignup(null);
      },
      cancelGoogleSignup: () => setGoogleSignup(null),
      register: (input) => authApi.register(input),
      verifySignup: async (signupId, code) => setUser(await authApi.verifySignup(signupId, code)),
      // Log out locally even if the server can't be reached.
      logout: async () => {
        await authApi.logout().catch(() => {});
        setUser(null);
      },
      updateUser: (changes) => setUser((current) => (current ? { ...current, ...changes } : current)),
    }),
    [user, status, googleSignup],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// The logged-in user and the login/logout actions, from any component inside AuthProvider.
export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside <AuthProvider>');
  return context;
}
