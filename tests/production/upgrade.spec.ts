import { preview } from 'vite';
import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { createHash } from 'node:crypto';

const digest = (contents: string) => 'sha256-' + createHash('sha256').update(contents).digest('base64');

// A navigation can start an automatic update before registration.update().
// Observe the installing worker before the server advertises new bytes.
async function installUpdate(page: Page, publish: () => void) {
  const pending = await page.evaluateHandle(async () => {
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
    return { registration, result };
  });
  try {
    publish();
    return await pending.evaluate(async ({ registration, result }) => {
      await registration.update();
      return result;
    });
  } finally {
    await pending.dispose();
  }
}

test('interrupted updates preserve the last working offline shell until a complete release installs', async ({ page, context, browserName }) => {
  const worker = readFileSync('src/service-worker.js', 'utf8');
  let revision = 'first';
  let published = revision;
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
    const version = request.url === '/sw.js' ? published : revision;
    const entry = '/assets/' + version + '.js';
    const css = '/assets/' + version + '.css';
    const sharedScript = library(version === 'stale-library' || version === 'revised' ? 2 : 1);
    const script = `document.body.textContent = "${version}"`;
    const styles = `body { --version: ${version}; }`;
    response.setHeader('Cache-Control', 'no-store');
    if (request.url === '/sw.js') {
      const build = {
        id: version, entry, files: ['/', entry, css, shared],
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
    let working = 'first';
    for (revision of [
      'missing', 'fallback', 'mismatch', 'mixed', 'empty', 'partial', 'stale', 'wrong-mime', 'plain', 'last',
      'stale-library', 'revised',
    ]) {
      // Let the old worker encounter the new document before it can install.
      await page.reload();
      expect(await page.locator('body').innerText(), `online during ${revision} update`).toBe(working);
      const complete = revision === 'last' || revision === 'revised';
      const state = await installUpdate(page, () => { published = revision; });
      expect(state, `installing ${revision}`).toBe(complete ? 'activated' : 'redundant');
      if (complete) working = revision;
      published = working;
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

test('an open game can save and load a fully installed update without a network connection', async ({ page }) => {
  // Serve a second production entry under its own URL, preserving the
  // build's actual bytes, integrity checks and relative dependencies.
  const html = readFileSync('dist/index.html', 'utf8');
  const worker = readFileSync('dist/sw.js', 'utf8');
  const { id, entry }: { id: string; entry: string } = JSON.parse(worker.split('\n')[0].split(' = ')[1].replace(/;$/, ''));
  let revision = 'first';
  const server = await preview({
    preview: { host: '127.0.0.1', port: 0, strictPort: true, open: false, headers: { 'Cache-Control': 'no-store' } },
    plugins: [{
      name: 'serve-test-releases',
      configurePreviewServer(server) {
        server.middlewares.use((request, response, next) => {
          if (revision === 'first') return next();
          const path = request.url?.split('?')[0];
          const alias = '/assets/' + revision + '.js';
          if (path === alias) {
            if (revision === 'broken') { response.writeHead(503).end(); return; }
            request.url = entry;
          } else if (path === '/' || path === '/sw.js') {
            response.setHeader('Content-Type', path === '/' ? 'text/html; charset=utf-8' : 'text/javascript');
            response.setHeader('Cache-Control', 'no-store');
            response.end((path === '/' ? html : worker.replace(id, revision)).split(entry).join(alias));
            return;
          }
          next();
        });
      },
    }],
  });
  const url = server.resolvedUrls!.local[0] + '?source=app';
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  const menu = button('More actions');
  const update = button('Save and load update');
  const count = page.locator('.header-clip-number');
  const stored = () => page.evaluate(() => ['upc_v2', 'upc_v2_backup'].map(key => {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw).state.clips : null;
  }));
  try {
    await page.setViewportSize({ width: 320, height: 620 });
    await page.addInitScript(() => {
      Date.now = () => 1789200000000;
      window.setInterval = (() => 0) as unknown as typeof window.setInterval;
    });
    await page.goto(url);
    await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
    await expect(menu).toHaveAttribute('title', 'More actions');
    await button('Make Paperclip').click();
    await button('Save game').click();
    await button('Make Paperclip').click();
    await expect(count).toHaveText('2');

    expect(await installUpdate(page, () => { revision = 'broken'; })).toBe('redundant');
    await expect(menu).toHaveAttribute('title', 'More actions');
    await menu.click();
    await expect(update).toHaveCount(0);
    const reset = button('Reset game');
    const before = await reset.boundingBox();
    const theme = page.getByRole('combobox', { name: 'Theme' });
    const themeBefore = await theme.boundingBox();
    await expect(page.getByRole('note')).toContainText('Based on Universal Paperclips');
    expect(await installUpdate(page, () => { revision = 'next'; })).toBe('activated');
    await expect(menu).toHaveAttribute('title', 'An app update is ready');
    await expect(update).toBeInViewport({ ratio: 1 });
    expect(await reset.boundingBox()).toEqual(before);
    expect(await theme.boundingBox()).toEqual(themeBefore);
    await expect(page.getByRole('link', { name: 'Privacy Policy' })).toHaveAttribute('href', '/privacy.html');
    await expect(count).toHaveText('2');
    await expect(page.locator('script[src="' + entry + '"]')).toHaveCount(1);
    expect(await stored()).toEqual([1, null]);
  } finally {
    await server.close();
  }

  // A failed checkpoint must keep the current document and unsaved clip.
  await page.evaluate(() => {
    const set = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key === 'upc_v2' && document.body.hasAttribute('data-full')) {
        throw new DOMException('Full', 'QuotaExceededError');
      }
      set.call(this, key, value);
    };
    document.body.setAttribute('data-full', '');
  });
  page.once('dialog', dialog => dialog.accept());
  await update.click();
  await expect(page.locator('.save-warning')).toContainText('Game could not be saved');
  await expect(count).toHaveText('2');
  expect(await stored()).toEqual([1, null]);

  await page.evaluate(() => document.body.removeAttribute('data-full'));
  // On the next opening the update leads, even on a short landscape phone.
  await page.setViewportSize({ width: 568, height: 320 });
  await menu.click();
  await expect(update).toBeInViewport({ ratio: 1 });
  await expect(page.locator('#header-actions button').first()).toHaveText('Save and load update');
  await update.click();
  await expect(page.locator('script[src="/assets/next.js"]')).toHaveCount(1);
  await expect(page).toHaveURL(url);
  await expect(count).toHaveText('2');
  await expect(menu).toHaveAttribute('title', 'More actions');
  expect(await stored()).toEqual([2, 1]);
});

test('returning to a long-running app checks at most hourly and tolerates offline updates', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(() => {
    Date.now = () => 1789200000000;
    window.setInterval = (() => 0) as unknown as typeof window.setInterval;
  });
  await page.goto('/');
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  const checks = await page.evaluate(() => {
    let attempts = 0;
    ServiceWorkerRegistration.prototype.update = async () => {
      attempts++;
      throw new TypeError('Offline');
    };
    function visibility(minutes: number, hidden = false) {
      Date.now = () => 1789200000000 + minutes * 60000;
      Object.defineProperty(document, 'hidden', { value: hidden, configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
      return attempts;
    }
    return [visibility(1), visibility(59), visibility(60, true), visibility(60), visibility(61), visibility(120)];
  });
  expect(checks).toEqual([0, 0, 0, 1, 1, 2]);
  await expect(page.getByRole('button', { name: 'More actions' })).toHaveAttribute('title', 'More actions');
  expect(errors).toEqual([]);
});
