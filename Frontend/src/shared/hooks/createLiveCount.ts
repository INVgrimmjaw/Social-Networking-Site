import { useCallback, useEffect, useRef, useState } from 'react';
import { usePolling } from './usePolling';

// A number shown in the header and kept fresh, such as an unread count. `useCount` reads it in a
// component: it loads at once, re-checks every `intervalMs` while the tab is visible, and re-checks
// right away whenever `refresh()` is called (for example after something was read).
export function createLiveCount(load: () => Promise<number>, intervalMs: number) {
  const refreshers = new Set<() => void>();

  function refresh() {
    refreshers.forEach((refreshOne) => refreshOne());
  }

  function useCount(): number {
    const [count, setCount] = useState(0);
    const latestRequest = useRef(0);

    // Answers can arrive out of order; only the newest request's answer is used.
    const reload = useCallback(async () => {
      const request = ++latestRequest.current;
      const value = await load();
      if (request === latestRequest.current) setCount(value);
    }, []);

    useEffect(() => {
      const reloadQuietly = () => void reload().catch(() => {});
      refreshers.add(reloadQuietly);
      reloadQuietly();
      return () => {
        refreshers.delete(reloadQuietly);
      };
    }, [reload]);

    usePolling(reload, intervalMs);
    return count;
  }

  return { useCount, refresh };
}
