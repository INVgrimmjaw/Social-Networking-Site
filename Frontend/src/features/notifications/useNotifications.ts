import { useCallback, useEffect, useRef, useState } from 'react';
import { usePolling } from '../../shared/hooks/usePolling';
import { notificationsApi } from './api';
import { NOTIFICATION_PAGE_SIZE, POLL_INTERVAL_MS } from './options';
import type { AppNotification } from './types';
import { refreshNotificationCount } from './unread';

// The notifications list: the newest page, re-checked on a timer, plus older pages on request.
export function useNotifications() {
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [error, setError] = useState<unknown>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadMoreError, setLoadMoreError] = useState<unknown>(null);
  const [markingAll, setMarkingAll] = useState(false);
  const [markAllError, setMarkAllError] = useState<unknown>(null);
  const latestRequest = useRef(0);
  const loadedOnce = useRef(false);

  // Loads the newest page. On a re-check it goes on top of what's shown: new and updated notifications
  // replace their old copies, and older pages already loaded stay below them.
  // Answers can arrive out of order; only the newest request's answer is used.
  const refresh = useCallback(async () => {
    const request = ++latestRequest.current;
    const firstLoad = !loadedOnce.current;
    try {
      const page = await notificationsApi.list({ limit: NOTIFICATION_PAGE_SIZE });
      if (request !== latestRequest.current) return;
      loadedOnce.current = true;
      if (firstLoad) {
        setNotifications(page.notifications);
        setNextCursor(page.nextCursor);
      } else {
        const fresh = new Set(page.notifications.map((notification) => notification.notificationId));
        setNotifications((current) => [
          ...page.notifications,
          ...current.filter((notification) => !fresh.has(notification.notificationId)),
        ]);
      }
      setError(null);
      setStatus('ready');
    } catch (err) {
      // Once the list has loaded, a failed re-check keeps showing it and the next one tries again.
      if (request !== latestRequest.current || loadedOnce.current) return;
      setError(err);
      setStatus('error');
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  usePolling(refresh, POLL_INTERVAL_MS.list, status === 'ready');

  function retry() {
    setError(null);
    setStatus('loading');
    void refresh();
  }

  async function loadMore() {
    if (!nextCursor || loadingMore) return;
    setLoadingMore(true);
    setLoadMoreError(null);
    try {
      const page = await notificationsApi.list({ limit: NOTIFICATION_PAGE_SIZE, cursor: nextCursor });
      setNotifications((current) => {
        const known = new Set(current.map((notification) => notification.notificationId));
        return [...current, ...page.notifications.filter((notification) => !known.has(notification.notificationId))];
      });
      setNextCursor(page.nextCursor);
    } catch (err) {
      setLoadMoreError(err);
    } finally {
      setLoadingMore(false);
    }
  }

  // Shows it as read at once. If the server didn't save it, the next re-check shows it unread again.
  function markRead(notificationId: string) {
    setNotifications((current) =>
      current.map((notification) =>
        notification.notificationId === notificationId ? { ...notification, read: true } : notification,
      ),
    );
    notificationsApi.markRead(notificationId).then(refreshNotificationCount, () => {});
  }

  async function markAllRead() {
    setMarkingAll(true);
    setMarkAllError(null);
    try {
      await notificationsApi.markAllRead();
      setNotifications((current) => current.map((notification) => (notification.read ? notification : { ...notification, read: true })));
      refreshNotificationCount();
      // Replaces any re-check that was already on its way with the old unread state.
      void refresh();
    } catch (err) {
      setMarkAllError(err);
    } finally {
      setMarkingAll(false);
    }
  }

  return {
    notifications,
    nextCursor,
    status,
    error,
    retry,
    loadingMore,
    loadMoreError,
    loadMore,
    markRead,
    markingAll,
    markAllError,
    markAllRead,
  };
}
