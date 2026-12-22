// Vite prepends the revision and exact paths emitted by this build.
const { id, entry, files } = self.paperclipsBuild;
const CACHE_PREFIX = 'paperclips-pwa-';
const CACHE_NAME = CACHE_PREFIX + id;

self.addEventListener('install', event => {
  event.waitUntil(installShell().then(() => self.skipWaiting()));
});

async function installShell() {
  const cache = await caches.open(CACHE_NAME);
  try {
    await cache.addAll(files.map(path => new Request(path, { cache: 'reload', redirect: 'error' })));
    const document = await cache.match('/', { ignoreVary: true });
    // The HTML can change between fetching the worker and downloading its shell.
    if (!document || !(await document.text()).includes(entry)) throw new Error('Deployment changed during install');
    // Some hosts return their HTML fallback with status 200 for missing assets.
    for (const path of files.filter(path => path.startsWith('/assets/'))) {
      const response = await cache.match(path, { ignoreVary: true });
      if (!response || response.headers.get('content-type')?.includes('text/html')) {
        throw new Error('Missing offline asset');
      }
    }
  } catch (error) {
    await caches.delete(CACHE_NAME);
    throw error;
  }
}

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(names => Promise.all(names
        .filter(name => name.startsWith(CACHE_PREFIX) && name !== CACHE_NAME)
        .map(name => caches.delete(name))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith(networkFirst(request, url.pathname === '/privacy.html' ? '/privacy.html' : '/'));
  } else if (!url.search && files.includes(url.pathname)) {
    event.respondWith(cached(url.pathname).then(response => response || fetch(request)));
  }
});

// Only immutable, explicitly listed shell files enter this cache. Ignore
// Vary: Origin because precaching and module loads send different headers.
async function cached(path) {
  try {
    return await caches.match(path, { cacheName: CACHE_NAME, ignoreVary: true });
  } catch {
    return undefined;
  }
}

async function networkFirst(request, fallback) {
  // A new document may need assets which haven't been published yet. Only
  // the installing worker can replace the offline document and its assets.
  try {
    const response = await fetch(request);
    if (response.ok || new URL(request.url).pathname !== fallback) return response;
    return (await cached(fallback)) || response;
  } catch {
    return (await cached(fallback)) || Response.error();
  }
}
