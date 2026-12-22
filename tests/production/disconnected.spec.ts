import { expect, test } from '@playwright/test';
import { preview } from 'vite';

test('a cold start can export and restore a save after the origin shuts down', async ({ page, context }, info) => {
  // Leave the browser's file and blob APIs online. Only the actual application
  // server goes away, and its responses cannot fall back to the HTTP cache.
  const server = await preview({
    preview: { host: '127.0.0.1', port: 0, strictPort: true, open: false, headers: { 'Cache-Control': 'no-store' } },
  });
  const root = server.resolvedUrls!.local[0];
  try {
    await page.goto(root);
    await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
    const preloads = await page.locator('link[rel="modulepreload"]').evaluateAll(links =>
      links.map(link => (link as HTMLLinkElement).href));
    expect(preloads).toEqual(expect.arrayContaining([
      expect.stringContaining('/assets/vendor-'), expect.stringContaining('/assets/messages-'),
    ]));
    for (const url of preloads) {
      expect(await page.evaluate(async url => !!await caches.match(url, { ignoreVary: true }), url), url).toBe(true);
    }
    await page.getByRole('button', { name: 'Make Paperclip', exact: true }).click();
    await page.getByRole('button', { name: 'Save game', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Game saved', exact: true })).toBeVisible();
    await page.close();
  } finally {
    await server.close();
  }

  const offline = await context.newPage();
  const errors: string[] = [];
  offline.on('pageerror', error => errors.push(error.message));
  await offline.setViewportSize({ width: 320, height: 640 });
  await offline.goto(root + '?source=app');
  const button = (name: string) => offline.getByRole('button', { name, exact: true });
  const clips = offline.locator('.header-clip-number');
  await expect(clips).toHaveText('1');
  await button('More actions').click();
  const download = offline.waitForEvent('download');
  await button('Download backup').click();
  const file = info.outputPath('cold-start.txt');
  await (await download).saveAs(file);

  await button('Make Paperclip').click();
  await button('Save game').click();
  await button('More actions').click();
  await button('Import save').click();
  await offline.getByLabel('Choose backup file').setInputFiles(file);
  await expect(offline.getByRole('status')).toContainText('new clip count will be 1.');
  await expect(clips).toHaveText('2');
  await button('Import').click();
  await expect(clips).toHaveText('1');
  await offline.goto(root + 'privacy.html');
  await expect(offline.getByRole('heading', { name: 'Privacy Policy', exact: true })).toBeVisible();
  await offline.goto(root);
  await expect(clips).toHaveText('1');
  expect(errors).toEqual([]);
});
