import { useEffect, useState } from 'react';
import { authApi } from './api';
import type { AuthProviders } from './types';

const NONE: AuthProviders = { google: null };

// Fetched once and shared by every page that asks. If the request fails, extra options stay
// hidden and the next page that asks tries again.
let request: Promise<AuthProviders> | null = null;

// null while loading.
export function useAuthProviders(): AuthProviders | null {
  const [providers, setProviders] = useState<AuthProviders | null>(null);

  useEffect(() => {
    let cancelled = false;
    request ??= authApi.providers().catch(() => {
      request = null;
      return NONE;
    });
    void request.then((result) => {
      if (!cancelled) setProviders(result);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  return providers;
}
