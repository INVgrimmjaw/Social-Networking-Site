import { useCallback, useEffect, useRef, useState } from 'react';
import { usePolling } from '../../shared/hooks/usePolling';
import { chatApi } from './api';
import { POLL_INTERVAL_MS } from './options';
import type { Conversation } from './types';

// The chat list. It re-checks on a timer, and whenever reload() is called (after sending or reading).
export function useConversations() {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [error, setError] = useState<unknown>(null);
  const latestRequest = useRef(0);
  const loadedOnce = useRef(false);

  // Answers can arrive out of order; only the newest request's answer is used.
  // Once the list has loaded, a failed re-check keeps showing it and the next one tries again.
  const reload = useCallback(async () => {
    const request = ++latestRequest.current;
    try {
      const list = await chatApi.listConversations();
      if (request !== latestRequest.current) return;
      loadedOnce.current = true;
      setConversations(list);
      setError(null);
      setStatus('ready');
    } catch (err) {
      if (request !== latestRequest.current || loadedOnce.current) return;
      setError(err);
      setStatus('error');
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  usePolling(reload, POLL_INTERVAL_MS.chatList, status === 'ready');

  const retry = useCallback(() => {
    setError(null);
    setStatus('loading');
    void reload();
  }, [reload]);

  return { conversations, status, error, reload, retry };
}
