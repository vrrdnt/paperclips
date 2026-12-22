// Vite prepends the revision and exact paths emitted by this build.
const { id, entry, styles, files, integrity } = self.paperclipsBuild;
const CACHE_PREFIX = 'paperclips-pwa-';
const CACHE_NAME = CACHE_PREFIX + id;

self.addEventListener('install', event => {
  event.waitUntil(installShell().then(() => self.skipWaiting()));
});

function mimeType(response) {
  return response?.headers.get('content-type')?.split(';')[0].trim().toLowerCase();
}

async function installShell() {
  const cache = await caches.open(CACHE_NAME);
  try {
    await cache.addAll(files.map(path => new Request(path, {
      cache: 'reload', redirect: 'error', integrity: integrity[path] ?? '',
    })));
    const document = await cache.match('/', { ignoreVary: true });
    // The host can add markup, but the document must still load this build.
    const html = await document?.text();
    if (mimeType(document) !== 'text/html' || !html?.includes(`src="${entry}"`)
      || styles.some(path => !html.includes(`href="${path}"`))) {
      throw new Error('Deployment changed during install');
    }
    // Correct bytes with the wrong MIME type can still fail to load.
    for (const path of files.filter(path => path.startsWith('/assets/'))) {
      const response = await cache.match(path, { ignoreVary: true });
      const type = mimeType(response);
      if (!response || type === 'text/html'
        || (path.endsWith('.js') && type !== 'text/javascript' && type !== 'application/javascript')
        || (path.endsWith('.css') && type !== 'text/css')) {
        throw new Error('Invalid offline asset');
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

  // Keep HTML paired with the installed bundles while the browser checks
  // for an update. A new release becomes visible on the next navigation.
  if (request.mode === 'navigate' && (url.pathname === '/' || url.pathname === '/index.html')) {
    event.respondWith(cached('/').then(response => response || fetch(request)));
  } else if (request.mode === 'navigate') {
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
  try {
    const response = await fetch(request);
    if (response.ok || new URL(request.url).pathname !== fallback) return response;
    return (await cached(fallback)) || response;
  } catch {
    return (await cached(fallback)) || Response.error();
  }
}
