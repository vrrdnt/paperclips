import { setSharedSession } from './browser/upgradeBackup';

const subscribers = new Set<() => void>();
let available = false;

export function updateReady() { return available; }

export function subscribeToUpdate(listener: () => void) {
  subscribers.add(listener);
  return () => { subscribers.delete(listener); };
}

function publish(ready: boolean) {
  if (ready === available) return;
  available = ready;
  for (const notify of subscribers) notify();
}

function watchBuild(workers: ServiceWorkerContainer) {
  // A controller change alone can mean a first installation. Only offer
  // to reload if this tab is actually running a different release.
  const loaded = new URL(import.meta.url).pathname;
  const ask = () => {
    try { workers.controller?.postMessage('paperclips:entry'); }
    catch { /* A retiring controller may already be gone. */ }
  };
  workers.addEventListener('message', event => {
    const reply = event.data;
    if (!workers.controller || event.source !== workers.controller ||
        reply?.type !== 'paperclips:entry' || typeof reply.entry !== 'string') return;
    setSharedSession(reply.shared !== false);
    publish(reply.entry !== loaded);
  });
  workers.addEventListener('controllerchange', () => { publish(false); ask(); });
  // Also compare when returning from the back/forward cache, where we
  // may have missed a change while this document was suspended.
  window.addEventListener('pageshow', event => { if (event.persisted) ask(); });
  ask();
}

export function registerServiceWorker(): void {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;

  window.addEventListener('load', async () => {
    try {
      const workers = navigator.serviceWorker;
      watchBuild(workers);
      const registration = await workers.register('/sw.js', { updateViaCache: 'none' });
      // Installed apps can stay open across releases. Check on return at
      // most once an hour, without a background timer or a forced reload.
      let checked = Date.now();
      document.addEventListener('visibilitychange', () => {
        const now = Date.now();
        if (document.hidden || available || (now >= checked && now - checked < 3600_000)) return;
        checked = now;
        void registration.update().catch(() => { /* The current shell still works offline. */ });
      });
    } catch (error) {
      console.warn('Service worker registration failed', error);
    }
  });
}
