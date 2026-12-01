import { useEffect, useState } from 'react';
import { usersApi, type PersonResult } from '../users';

// Waits this long after the last key press before searching, so typing a name sends one request.
const TYPING_PAUSE_MS = 250;

type Answer = { query: string; people: PersonResult[] } | { query: string; error: unknown };

// People to start a chat with, found by name or @username as the user types.
export function usePeopleSearch(text: string) {
  const query = text.trim();
  const [answer, setAnswer] = useState<Answer | null>(null);

  useEffect(() => {
    if (!query) return;
    let ignore = false; // set once this answer is no longer wanted
    const timer = setTimeout(() => {
      usersApi.search({ text: query }).then(
        (people) => {
          if (!ignore) setAnswer({ query, people });
        },
        (error: unknown) => {
          if (!ignore) setAnswer({ query, error });
        },
      );
    }, TYPING_PAUSE_MS);
    return () => {
      ignore = true;
      clearTimeout(timer);
    };
  }, [query]);

  // While a new search runs, the previous results stay on screen.
  const previous = answer && 'people' in answer ? answer.people : [];
  if (!query) return { status: 'idle' as const, people: [], error: null };
  if (answer?.query !== query) return { status: 'loading' as const, people: previous, error: null };
  if ('error' in answer) return { status: 'error' as const, people: [], error: answer.error };
  return { status: 'ready' as const, people: answer.people, error: null };
}
