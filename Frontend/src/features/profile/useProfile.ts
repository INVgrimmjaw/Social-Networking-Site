import { useCallback, useEffect, useState } from 'react';
import { usersApi, type UserProfile } from '../users';

// Loads someone's profile. refresh() fetches it again without showing the loading state,
// after something on the page changed it (following, answering a request).
export function useProfile(username: string) {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [error, setError] = useState<unknown>(null);

  const load = useCallback(async () => {
    setStatus('loading');
    setError(null);
    try {
      setProfile(await usersApi.getProfile(username));
      setStatus('ready');
    } catch (err) {
      setError(err);
      setStatus('error');
    }
  }, [username]);

  const refresh = useCallback(async () => {
    try {
      setProfile(await usersApi.getProfile(username));
    } catch {
      // The page keeps what it has; the next change tries again.
    }
  }, [username]);

  useEffect(() => {
    void load();
  }, [load]);

  return { profile, status, error, reload: load, refresh, setProfile };
}
