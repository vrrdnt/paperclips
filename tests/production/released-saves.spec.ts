import { expect, test, type Page } from '@playwright/test';
import { preview } from 'vite';
import { readReleasedSave, releasedStages } from '../fixtures';

async function checkpoint(page: Page, raw: string) {
  const records = () => page.evaluate(() => ({
    save: localStorage.getItem('upc_v2'),
    previous: localStorage.getItem('upc_v2_backup'),
    theme: localStorage.getItem('paperclips.theme'),
    density: localStorage.getItem('paperclips.density'),
  }));
  const expected = { save: raw, previous: null, theme: 'paper', density: 'compact' };
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  await expect(button('Save game')).toBeVisible();
  expect(await records()).toEqual(expected);
  await button('Save game').click();
  await expect(button('Game saved')).toBeVisible();
  expect(await records()).toEqual(expected);
}

for (const stage of releasedStages) {
  test(`the installed build keeps a released ${stage} save on first open, save and offline relaunch`, async ({ page, context }) => {
    const raw = readReleasedSave(stage);
    const savedAt: number = JSON.parse(raw).savedAt;
    // Model a regular app update on the existing origin. Only the first
    // page seeds storage. The next one has no network or seed script.
    await context.addInitScript(now => {
      Date.now = () => now;
      window.setInterval = (() => 0) as unknown as typeof window.setInterval;
    }, savedAt);
    const server = await preview({
      preview: { host: '127.0.0.1', port: 0, strictPort: true, open: false, headers: { 'Cache-Control': 'no-store' } },
    });
    const root = server.resolvedUrls!.local[0];
    try {
      await page.setViewportSize({ width: 1280, height: 840 });
      await page.goto(root + 'privacy.html');
      await page.evaluate(raw => {
        localStorage.setItem('upc_v2', raw);
        localStorage.setItem('paperclips.theme', 'paper');
        localStorage.setItem('paperclips.density', 'compact');
      }, raw);
      await page.goto(root);
      await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
      await checkpoint(page, raw);
      await page.close();
    } finally {
      await server.close();
    }

    const offline = await context.newPage();
    await offline.setViewportSize({ width: 375, height: 720 });
    await offline.goto(root + '?source=app');
    if (stage === 'market') {
      await offline.getByRole('tab', { name: 'Strategy' }).click();
      await expect(offline.locator('.stock-open')).toHaveCount(5);
      await offline.getByRole('button', { name: /^KIYB,/ }).click();
      const dialog = offline.getByRole('dialog', { name: 'Keene & Irwin Bearings (KIYB)' });
      await expect(dialog).toContainText('Grinds the tiny steel balls');
      await dialog.getByRole('button', { name: 'Close' }).click();
    }
    await checkpoint(offline, raw);
  });
}
