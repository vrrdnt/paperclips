export function registerServiceWorker(): void {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;

  window.addEventListener('load', () => {
    // The worker discovers build assets from the same HTML it caches for offline use.
    navigator.serviceWorker.register('/sw.js').catch(error => {
      console.warn('Service worker registration failed', error);
    });
  });
}
