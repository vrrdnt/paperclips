import { useSyncExternalStore } from 'react';
import { useDisplay } from '../browser/display';

const query = window.matchMedia('(prefers-reduced-motion: reduce)');

function subscribe(notify: () => void) {
  query.addEventListener('change', notify);
  return () => query.removeEventListener('change', notify);
}

export function useReducedMotion() {
  const device = useSyncExternalStore(subscribe, () => query.matches);
  const { reduceMotion } = useDisplay();
  return device || reduceMotion;
}
