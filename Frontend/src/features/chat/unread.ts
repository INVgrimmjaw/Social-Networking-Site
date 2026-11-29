import { useCallback, useEffect, useRef, useState } from 'react';
import { chatApi } from './api';
import { POLL_INTERVAL_MS } from './options';
import { usePolling } from './usePolling';

// Every mounted useUnreadCount registers here, so refreshUnreadCount can reach them.
const refreshers = new Set<() => void>();

// Re-checks the unread count now instead of at the next tick. Called after a chat is read or a message is sent.
export function refreshUnreadCount() {
  refreshers.forEach((refresh) => refresh());
}

// How many chats have unread messages, for the Messages link in the header.
export function useUnreadCount(): number {
  const [count, setCount] = useState(0);
  const latestRequest = useRef(0);

  // Answers can arrive out of order; only the newest request's answer is used.
  const refresh = useCallback(async () => {
    const request = ++latestRequest.current;
    const unread = await chatApi.getUnreadCount();
    if (request === latestRequest.current) setCount(unread);
  }, []);

  useEffect(() => {
    const refreshQuietly = () => void refresh().catch(() => {});
    refreshers.add(refreshQuietly);
    refreshQuietly();
    return () => {
      refreshers.delete(refreshQuietly);
    };
  }, [refresh]);

  usePolling(refresh, POLL_INTERVAL_MS.unreadCount);
  return count;
}
