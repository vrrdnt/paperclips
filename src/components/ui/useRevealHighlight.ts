import { useCallback, useSyncExternalStore } from 'react';

const seenRevealKeys = new Set<string>();
const listeners = new Set<() => void>();

let initialRevealWindowOpen = true;
let initialRevealTimerStarted = false;

function closeInitialRevealWindowSoon() {
  if (initialRevealTimerStarted) return;
  initialRevealTimerStarted = true;

  if (typeof window === 'undefined') {
    initialRevealWindowOpen = false;
    return;
  }

  window.setTimeout(() => {
    initialRevealWindowOpen = false;
  }, 0);
}

export function useRevealHighlight(revealKey: string) {
  const subscribe = useCallback((notify: () => void) => {
    // Cards already on screen at startup should never appear as new.
    if (initialRevealWindowOpen) seenRevealKeys.add(revealKey);
    closeInitialRevealWindowSoon();
    listeners.add(notify);
    return () => { listeners.delete(notify); };
  }, [revealKey]);

  const isHighlighted = useSyncExternalStore(subscribe,
    () => !initialRevealWindowOpen && !seenRevealKeys.has(revealKey));

  const acknowledgeReveal = useCallback(() => {
    if (seenRevealKeys.has(revealKey)) return;
    seenRevealKeys.add(revealKey);
    for (const notify of listeners) notify();
  }, [revealKey]);

  return { isHighlighted, acknowledgeReveal };
}
