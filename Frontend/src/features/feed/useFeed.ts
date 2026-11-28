import { useCallback, useEffect, useState } from 'react';
import type { Post } from '../posts';
import { feedApi } from './api';

const PAGE_SIZE = 20;

// Loads the feed page by page and lets a newly created post appear at the top right away.
export function useFeed() {
  const [posts, setPosts] = useState<Post[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [error, setError] = useState<unknown>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadMoreError, setLoadMoreError] = useState<unknown>(null);

  const loadFirstPage = useCallback(async () => {
    setStatus('loading');
    setError(null);
    try {
      const page = await feedApi.getPage({ limit: PAGE_SIZE });
      setPosts(page.posts);
      setNextCursor(page.nextCursor);
      setStatus('ready');
    } catch (err) {
      setError(err);
      setStatus('error');
    }
  }, []);

  const loadMore = useCallback(async () => {
    if (!nextCursor || loadingMore) return;
    setLoadingMore(true);
    setLoadMoreError(null);
    try {
      const page = await feedApi.getPage({ limit: PAGE_SIZE, cursor: nextCursor });
      setPosts((current) => [...current, ...page.posts]);
      setNextCursor(page.nextCursor);
    } catch (err) {
      setLoadMoreError(err);
    } finally {
      setLoadingMore(false);
    }
  }, [nextCursor, loadingMore]);

  const addPost = useCallback((post: Post) => setPosts((current) => [post, ...current]), []);

  useEffect(() => {
    void loadFirstPage();
  }, [loadFirstPage]);

  return { posts, nextCursor, status, error, loadingMore, loadMoreError, loadMore, reload: loadFirstPage, addPost };
}
