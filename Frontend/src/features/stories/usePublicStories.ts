import { useCallback, useEffect, useState } from 'react';
import type { Post } from '../posts';
import { storiesApi } from './api';

// Loads the stories anyone can see, newest first, `pageSize` at a time.
export function usePublicStories(pageSize: number) {
  const [stories, setStories] = useState<Post[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [error, setError] = useState<unknown>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadMoreError, setLoadMoreError] = useState<unknown>(null);

  const loadFirstPage = useCallback(async () => {
    setStatus('loading');
    setError(null);
    try {
      const page = await storiesApi.getPublicPage({ limit: pageSize });
      setStories(page.posts);
      setNextCursor(page.nextCursor);
      setStatus('ready');
    } catch (err) {
      setError(err);
      setStatus('error');
    }
  }, [pageSize]);

  const loadMore = useCallback(async () => {
    if (!nextCursor || loadingMore) return;
    setLoadingMore(true);
    setLoadMoreError(null);
    try {
      const page = await storiesApi.getPublicPage({ limit: pageSize, cursor: nextCursor });
      setStories((current) => [...current, ...page.posts]);
      setNextCursor(page.nextCursor);
    } catch (err) {
      setLoadMoreError(err);
    } finally {
      setLoadingMore(false);
    }
  }, [nextCursor, loadingMore, pageSize]);

  useEffect(() => {
    void loadFirstPage();
  }, [loadFirstPage]);

  return { stories, nextCursor, status, error, loadingMore, loadMoreError, loadMore, reload: loadFirstPage };
}
