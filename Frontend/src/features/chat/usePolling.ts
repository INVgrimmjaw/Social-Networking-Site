import { useEffect, useEffectEvent } from 'react';

// Calls `poll` every `intervalMs` while `enabled` is true and the browser tab is visible, and right
// away when the tab becomes visible again. Each call finishes before the next one is timed, so slow
// answers never pile up. Errors are ignored: the next call tries again.
export function usePolling(poll: () => Promise<unknown> | void, intervalMs: number, enabled = true) {
  const onPoll = useEffectEvent(poll);

  useEffect(() => {
    if (!enabled) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let stopped = false;

    const tick = async () => {
      timer = undefined;
      if (document.visibilityState === 'visible') {
        try {
          await onPoll();
        } catch {
          // The next tick tries again.
        }
      }
      if (!stopped) timer = setTimeout(tick, intervalMs);
    };

    // Only while waiting for the next tick: a call that is running schedules the next one itself.
    const checkWhenShown = () => {
      if (document.visibilityState === 'visible' && timer !== undefined) {
        clearTimeout(timer);
        void tick();
      }
    };

    timer = setTimeout(tick, intervalMs);
    document.addEventListener('visibilitychange', checkWhenShown);
    return () => {
      stopped = true;
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', checkWhenShown);
    };
  }, [intervalMs, enabled]);
}
