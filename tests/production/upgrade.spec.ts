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
  const shared = '/assets/shared.js';
  const downloads: string[] = [];
  const library = (version: number) => `document.documentElement.dataset.library = "${version}"`;
  // Exercise the real worker lifecycle across successive deployments, isolated
  // from the production preview server used by the rest of the suite.
  const server = createServer((request, response) => {
    if (disconnected) {
      request.socket.destroy();
      return;
    }
    const entry = '/assets/' + revision + '.js';
    const css = '/assets/' + revision + '.css';
    const sharedScript = library(revision === 'stale-library' || revision === 'revised' ? 2 : 1);
    const script = `document.body.textContent = "${revision}"`;
    const styles = `body { --version: ${revision}; }`;
    response.setHeader('Cache-Control', 'no-store');
    if (request.url === '/sw.js') {
      const build = {
        id: revision, entry, files: ['/', entry, css, shared],
        styles: [css], integrity: { [entry]: digest(script), [css]: digest(styles), [shared]: digest(sharedScript) },
      };
      response.setHeader('Content-Type', 'text/javascript');
      response.end(`self.paperclipsBuild = ${JSON.stringify(build)};\n${worker}`);
    } else if (request.url === '/') {
      response.setHeader('Content-Type', revision === 'plain' ? 'text/plain' : 'text/html; charset=UTF-8');
      const src = revision === 'mismatch' ? '/assets/other.js' : entry;
      const href = revision === 'mixed' ? '/assets/other.css' : css;
      response.end(`<link rel="stylesheet" href="${href}"><body><script src="${shared}"></script><script src="${src}"></script></body>`);
    } else if (request.url === shared) {
      downloads.push(revision);
      response.setHeader('Content-Type', 'text/javascript');
      response.end(revision === 'stale-library' ? library(1) : sharedScript);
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
    await expect(page.locator('html')).toHaveAttribute('data-library', '1');
    downloads.length = 0;
    const update = () => page.evaluate(async () => {
      const registration = await navigator.serviceWorker.ready;
      const result = new Promise<string>((resolve, reject) => {
        registration.addEventListener('updatefound', () => {
          const install = registration.installing;
          if (!install) return reject(new Error('Lost installing worker before observing its state'));
          const check = () => {
            if (install.state === 'activated' || install.state === 'redundant') resolve(install.state);
          };
          install.addEventListener('statechange', check);
          check();
        }, { once: true });
      });
      await registration.update();
      return result;
    });
    let working = 'first';
    for (revision of [
      'missing', 'fallback', 'mismatch', 'mixed', 'empty', 'partial', 'stale', 'wrong-mime', 'plain', 'last',
      'stale-library', 'revised',
    ]) {
      // Let the old worker encounter the new document before it can install.
      await page.reload();
      expect(await page.locator('body').innerText(), `online during ${revision} update`).toBe(working);
      const complete = revision === 'last' || revision === 'revised';
      expect(await update(), `installing ${revision}`).toBe(complete ? 'activated' : 'redundant');
      if (complete) working = revision;
      if (revision === 'last') expect(downloads).toEqual([]);
      // Playwright's offline emulation prevents WebKit from navigating even
      // to a cached page. Disconnect the HTTP origin itself in every engine.
      disconnected = true;
      if (browserName !== 'webkit') await context.setOffline(true);
      await page.reload();
      await expect(page.locator('body')).toHaveText(working);
      await expect(page.locator('html')).toHaveAttribute('data-library', working === 'revised' ? '2' : '1');
      expect(await page.evaluate(() => getComputedStyle(document.body).getPropertyValue('--version').trim())).toBe(working);
      expect(await page.evaluate(() => caches.keys())).toEqual(['paperclips-pwa-' + working]);
      if (browserName !== 'webkit') await context.setOffline(false);
      disconnected = false;
    }
    // A changed digest at the same URL must trigger a verified download.
    expect(downloads).toEqual(['stale-library', 'revised']);
  } finally {
    server.close();
    server.closeAllConnections();
  }
});
