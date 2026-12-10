import { useEffect, useState } from 'react';
import type { Post } from '../posts';
import { exploreApi } from './api';
import type { StoryScope } from './scopes';

const PAGE_SIZE = 20;

// Runs one search for stories and loads its results page by page.
// Give the component that uses it a `key` made from the search (ExplorePage does), so a new
// search starts from empty results, and answers that arrive late for an old search are dropped.
export function useSearch(text: string, scope: StoryScope) {
  const [posts, setPosts] = useState<Post[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [status, setStatus] = useState<'idle' | 'loading' | 'ready' | 'error'>(text ? 'loading' : 'idle');
  const [error, setError] = useState<unknown>(null);
  const [attempt, setAttempt] = useState(0);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadMoreError, setLoadMoreError] = useState<unknown>(null);

  useEffect(() => {
    if (!text) return;
    let ignore = false; // set once this answer is no longer wanted
    exploreApi.search({ text, scope, limit: PAGE_SIZE }).then(
      (page) => {
        if (ignore) return;
        setPosts(page.posts);
        setNextCursor(page.nextCursor);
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
  }, [text, scope, attempt]);

  function retry() {
    setError(null);
    setStatus('loading');
    setAttempt((count) => count + 1);
  }

  async function loadMore() {
    if (!nextCursor || loadingMore) return;
    setLoadingMore(true);
    setLoadMoreError(null);
    try {
      const page = await exploreApi.search({ text, scope, limit: PAGE_SIZE, cursor: nextCursor });
      setPosts((current) => [...current, ...page.posts]);
      setNextCursor(page.nextCursor);
    } catch (err) {
      setLoadMoreError(err);
    } finally {
      setLoadingMore(false);
    }
  }

  return { posts, nextCursor, status, error, retry, loadingMore, loadMoreError, loadMore };
}
