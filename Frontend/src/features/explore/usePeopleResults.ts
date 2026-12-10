import { useEffect, useState } from 'react';
import { usersApi, type PersonResult } from '../users';

// The people whose name or username contains the search text: everyone with an account, whether or not they've
// posted (never the person searching). Give the component that uses it a `key` made from the search (ExplorePage
// does), so a new search starts empty and late answers for an old one are dropped.
export function usePeopleResults(text: string, limit: number) {
  const [people, setPeople] = useState<PersonResult[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [error, setError] = useState<unknown>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let ignore = false; // set once this answer is no longer wanted
    usersApi.search({ text, limit }).then(
      (found) => {
        if (ignore) return;
        setPeople(found);
        setStatus('ready');
      },
      (err: unknown) => {
        if (ignore) return;
        setError(err);
        setStatus('error');
      },
    );
    return () => {
      ignore = true;
    };
  }, [text, limit, attempt]);

  function retry() {
    setError(null);
    setStatus('loading');
    setAttempt((count) => count + 1);
  }

  return { people, status, error, retry };
}
