import { useEffect, useState } from 'react';
import { authApi } from './api';
import type { AuthProviders } from './types';

const NONE: AuthProviders = { google: null };

// Fetched once and shared by every page that asks. If the request fails, extra options stay
// hidden and the next page that asks tries again.
let request: Promise<AuthProviders> | null = null;

// Starts fetching the sign-in options, once. AuthContext calls it as soon as it knows the visitor isn't logged
// in, so the options are usually known before the login or sign-up page opens.
export function preloadAuthProviders(): Promise<AuthProviders> {
  request ??= authApi.providers().catch(() => {
    request = null;
    return NONE;
  });
  return request;
}

// null while loading.
export function useAuthProviders(): AuthProviders | null {
  const [providers, setProviders] = useState<AuthProviders | null>(null);

  useEffect(() => {
    let cancelled = false;
    void preloadAuthProviders().then((result) => {
      if (!cancelled) setProviders(result);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  return providers;
}
