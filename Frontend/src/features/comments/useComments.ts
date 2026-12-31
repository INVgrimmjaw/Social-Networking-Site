import { useCallback, useEffect, useState } from 'react';
import { commentsApi } from './api';
import { COMMENT_PAGE_SIZE } from './options';
import type { Comment } from './types';

// One post's comments: the newest page on open, Load more for older ones, and a new comment added at the top.
export function useComments(postId: string) {
  const [comments, setComments] = useState<Comment[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [attempt, setAttempt] = useState(0);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadMoreFailed, setLoadMoreFailed] = useState(false);

  useEffect(() => {
    let ignore = false; // set once this answer is no longer wanted
    commentsApi.list({ postId, limit: COMMENT_PAGE_SIZE }).then(
      (page) => {
        if (ignore) return;
        setComments(page.comments);
        setNextCursor(page.nextCursor);
        setStatus('ready');
      },
      () => {
        if (!ignore) setStatus('error');
      },
    );
    return () => {
      ignore = true;
    };
  }, [postId, attempt]);

  const retry = useCallback(() => {
    setStatus('loading');
    setAttempt((count) => count + 1);
  }, []);

  async function loadMore() {
    if (!nextCursor || loadingMore) return;
    setLoadingMore(true);
    setLoadMoreFailed(false);
    try {
      const page = await commentsApi.list({ postId, limit: COMMENT_PAGE_SIZE, cursor: nextCursor });
      setComments((current) => [...current, ...page.comments]);
      setNextCursor(page.nextCursor);
    } catch {
      setLoadMoreFailed(true);
    } finally {
      setLoadingMore(false);
    }
  }

  const add = useCallback((comment: Comment) => setComments((current) => [comment, ...current]), []);
  const remove = useCallback(
    (commentId: string) => setComments((current) => current.filter((comment) => comment.commentId !== commentId)),
    [],
  );

  return { comments, nextCursor, status, retry, loadingMore, loadMoreFailed, loadMore, add, remove };
}
