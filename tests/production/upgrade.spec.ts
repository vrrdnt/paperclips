import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { createHash } from 'node:crypto';

const digest = (contents: string) => 'sha256-' + createHash('sha256').update(contents).digest('base64');

test('interrupted updates preserve the last working offline shell until a complete release installs', async ({ page, context, browserName }) => {
  const worker = readFileSync('src/service-worker.js', 'utf8');
  let revision = 'first';
  let disconnected = false;
  // Exercise the real worker lifecycle across successive deployments, isolated
  // from the production preview server used by the rest of the suite.
  const server = createServer((request, response) => {
    if (disconnected) {
      request.socket.destroy();
      return;
    }
    const entry = '/assets/' + revision + '.js';
    const css = '/assets/' + revision + '.css';
    const script = `document.body.textContent = "${revision}"`;
    const styles = `body { --version: ${revision}; }`;
    response.setHeader('Cache-Control', 'no-store');
    if (request.url === '/sw.js') {
      const build = {
        id: revision, entry, files: ['/', entry, css],
        styles: [css], integrity: { [entry]: digest(script), [css]: digest(styles) },
      };
      response.setHeader('Content-Type', 'text/javascript');
      response.end(`self.paperclipsBuild = ${JSON.stringify(build)};\n${worker}`);
    } else if (request.url === '/') {
      response.setHeader('Content-Type', revision === 'plain' ? 'text/plain' : 'text/html; charset=UTF-8');
      const src = revision === 'mismatch' ? '/assets/other.js' : entry;
      const href = revision === 'mixed' ? '/assets/other.css' : css;
      response.end(`<link rel="stylesheet" href="${href}"><body><script src="${src}"></script></body>`);
    } else if (request.url === css) {
      response.setHeader('Content-Type', 'text/css');
      response.end(revision === 'partial' ? styles.slice(0, 6) : styles);
    } else if (request.url === entry && revision === 'fallback') {
      response.setHeader('Content-Type', 'text/html');
      response.end('<p>Missing bundle</p>');
    } else if (request.url === entry && revision !== 'missing') {
      response.setHeader('Content-Type', revision === 'wrong-mime' ? 'text/plain' : 'text/javascript');
      response.end(revision === 'empty' ? '' : revision === 'stale' ? script.replace('stale', 'other') : script);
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
    for (revision of ['missing', 'fallback', 'mismatch', 'mixed', 'empty', 'partial', 'stale', 'wrong-mime', 'plain', 'last']) {
      // Let the old worker encounter the new document before it can install.
      await page.reload();
      expect(await page.locator('body').innerText(), `online during ${revision} update`).toBe('first');
      expect(await update()).toBe(revision === 'last' ? 'activated' : 'redundant');
      const working = revision === 'last' ? 'last' : 'first';
      // Playwright's offline emulation prevents WebKit from navigating even
      // to a cached page. Disconnect the HTTP origin itself in every engine.
      disconnected = true;
      if (browserName !== 'webkit') await context.setOffline(true);
      await page.reload();
      await expect(page.locator('body')).toHaveText(working);
      expect(await page.evaluate(() => getComputedStyle(document.body).getPropertyValue('--version').trim())).toBe(working);
      expect(await page.evaluate(() => caches.keys())).toEqual(['paperclips-pwa-' + working]);
      if (browserName !== 'webkit') await context.setOffline(false);
      disconnected = false;
    }
  } finally {
    server.close();
    server.closeAllConnections();
  }
});
