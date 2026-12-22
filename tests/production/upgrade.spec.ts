import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { once } from 'node:events';

test('interrupted updates preserve the last working offline shell until a complete release installs', async ({ page, context }) => {
  const worker = readFileSync('src/service-worker.js', 'utf8');
  let revision = 'first';
  // Exercise the real worker lifecycle across successive deployments, isolated
  // from the production preview server used by the rest of the suite.
  const server = createServer((request, response) => {
    const entry = '/assets/' + revision + '.js';
    response.setHeader('Cache-Control', 'no-store');
    if (request.url === '/sw.js') {
      const build = { id: revision, entry, files: ['/', entry] };
      response.setHeader('Content-Type', 'text/javascript');
      response.end(`self.paperclipsBuild = ${JSON.stringify(build)};\n${worker}`);
    } else if (request.url === '/') {
      response.setHeader('Content-Type', 'text/html');
      const src = revision === 'mismatch' ? '/assets/other.js' : entry;
      response.end(`<body><script src="${src}"></script></body>`);
    } else if (request.url === entry && revision === 'fallback') {
      response.setHeader('Content-Type', 'text/html');
      response.end('<p>Missing bundle</p>');
    } else if (request.url === entry && revision !== 'missing') {
      response.setHeader('Content-Type', 'text/javascript');
      response.end(`document.body.textContent = "${revision}"`);
    } else {
      response.writeHead(404).end();
    }
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  try {
    const address = server.address();
    if (!address || typeof address === 'string') throw new Error('Missing test server port');
    await page.goto(`http://127.0.0.1:${address.port}/`);
    await page.evaluate(async () => {
      await navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' });
      await navigator.serviceWorker.ready;
    });
    await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
    const update = () => page.evaluate(async () => {
      const registration = await navigator.serviceWorker.ready;
      const result = new Promise<string>(resolve => {
        registration.addEventListener('updatefound', () => {
          const install = registration.installing!;
          install.addEventListener('statechange', () => {
            if (install.state === 'activated' || install.state === 'redundant') resolve(install.state);
          });
        }, { once: true });
      });
      await registration.update();
      return result;
    });
    for (revision of ['missing', 'fallback', 'mismatch', 'last']) {
      // Let the old worker encounter the new document before it can install.
      await page.reload();
      expect(await update()).toBe(revision === 'last' ? 'activated' : 'redundant');
      const working = revision === 'last' ? 'last' : 'first';
      await context.setOffline(true);
      await page.reload();
      await expect(page.locator('body')).toHaveText(working);
      expect(await page.evaluate(() => caches.keys())).toEqual(['paperclips-pwa-' + working]);
      await context.setOffline(false);
    }
  } finally {
    server.close();
    server.closeAllConnections();
  }
});
