import { createContext, useCallback, useContext, useLayoutEffect, useState, useSyncExternalStore } from 'react';

function createReveals() {
  const seen = new Set<string>();
  const listeners = new Set<() => void>();
  let initial = true;
  return {
    mount(key: string) { if (initial) seen.add(key); },
    ready() { initial = false; },
    isNew: (key: string) => !initial && !seen.has(key),
    subscribe(notify: () => void) {
      listeners.add(notify);
      return () => { listeners.delete(notify); };
    },
    acknowledge(key: string) {
      if (seen.has(key)) return;
      seen.add(key);
      for (const notify of listeners) notify();
    },
  };
}

export const RevealContext = createContext<ReturnType<typeof createReveals> | null>(null);

// The layout remounts on import or reset. Its first set of cards is familiar,
// including those on hidden phone tabs. Child layout effects register first.
export function useLayoutReveals() {
  const [reveals] = useState(createReveals);
  useLayoutEffect(() => reveals.ready(), [reveals]);
  return reveals;
}

export function useReveals() {
  const reveals = useContext(RevealContext);
  if (!reveals) throw new Error('A reveal must belong to a game layout.');
  return reveals;
}

export function useRevealHighlight(key: string) {
  const reveals = useReveals();
  useLayoutEffect(() => reveals.mount(key), [reveals, key]);
  const isHighlighted = useSyncExternalStore(reveals.subscribe, () => reveals.isNew(key));
  const acknowledgeReveal = useCallback(() => reveals.acknowledge(key), [reveals, key]);
  return { isHighlighted, acknowledgeReveal };
}
