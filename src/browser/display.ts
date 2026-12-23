import { useSyncExternalStore } from 'react';

const key = 'paperclips.display';
export const defaults = { graphics: true, reduceMotion: false, contrast: false };
type Preferences = typeof defaults;
let current = defaults;
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export const useDisplay = () => useSyncExternalStore(subscribe, () => current);
export const useGraphics = () => useSyncExternalStore(subscribe, () => current.graphics);

export function setDisplay(next: Preferences, persist = true) {
  current = next;
  const root = document.documentElement;
  root.toggleAttribute('data-no-graphics', !next.graphics);
  root.toggleAttribute('data-reduce-motion', next.reduceMotion);
  root.toggleAttribute('data-high-contrast', next.contrast);
  if (persist) {
    try { localStorage.setItem(key, JSON.stringify(next)); }
    catch { /* Keep the player's choices for this session. */ }
  }
  for (const notify of listeners) notify();
}

// This preference belongs to the device, independently of imports and run resets.
export function initializeDisplay() {
  let saved: Partial<Preferences> | null = null;
  try { saved = JSON.parse(localStorage.getItem(key) ?? 'null'); }
  catch { /* Corrupt or inaccessible preferences use the defaults. */ }
  setDisplay({
    graphics: saved?.graphics !== false,
    reduceMotion: saved?.reduceMotion === true,
    contrast: saved?.contrast === true,
  }, false);
}
