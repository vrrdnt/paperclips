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

function usableAsset(path, response) {
  if (response?.status !== 200 || response.redirected) return false;
  const type = mimeType(response);
  if (path.endsWith('.js')) return type === 'text/javascript' || type === 'application/javascript';
  if (path.endsWith('.css')) return type === 'text/css';
  return type !== 'text/html';
}

async function reusableAsset(previous, path) {
  if (!previous || !path.startsWith('/assets/') || !integrity[path]) return;
  try {
    const response = await caches.match(path, { cacheName: previous, ignoreVary: true });
    if (!usableAsset(path, response) || response.url !== self.location.origin + path) return;
    // Check the actual bytes against the incoming build, even for an identical URL.
    const hash = await crypto.subtle.digest('SHA-256', await response.clone().arrayBuffer());
    if ('sha256-' + btoa(String.fromCharCode(...new Uint8Array(hash))) === integrity[path]) return response;
  } catch {
    // An unreadable old cache is a miss. Fetch a fresh, integrity-checked copy.
  }
}

async function installShell() {
  const cache = await caches.open(CACHE_NAME);
  try {
    const previous = (await caches.keys()).find(name => name.startsWith(CACHE_PREFIX) && name !== CACHE_NAME);
    const copies = await Promise.all(files.map(path => reusableAsset(previous, path)));
    const missing = files.filter((_, index) => !copies[index]);
    await cache.addAll(missing.map(path => new Request(path, {
      cache: 'reload', redirect: 'error', integrity: integrity[path] ?? '',
    })));
    for (const [index, response] of copies.entries()) {
      if (response) await cache.put(files[index], response);
    }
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
      if (!usableAsset(path, response)) throw new Error('Invalid offline asset');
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

// Identify the bundle that a reload will receive. The page asks its own
// controller, so it only announces a fully installed shell.
self.addEventListener('message', event => {
  if (event.data !== 'paperclips:entry' || !event.source) return;
  const source = event.source;
  const reply = shared => source.postMessage({ type: 'paperclips:entry', entry, shared });
  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    .then(windows => reply(windows.some(client => client.id !== source.id &&
      ['/', '/index.html'].includes(new URL(client.url).pathname))), () => reply(true)));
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
    const page = url.pathname.endsWith('.html') && files.includes(url.pathname);
    event.respondWith(networkFirst(request, page ? url.pathname : '/'));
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
