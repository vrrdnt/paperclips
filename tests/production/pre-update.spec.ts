import { expect, test, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { preview } from 'vite';
import { readReleasedSave } from '../fixtures';
import { makeInitialState } from '../../src/game/state';
import { serializeSave } from '../../src/game/saveCodec';

const original = readReleasedSave('market');
const now: number = JSON.parse(original).savedAt;
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const checkpoints = (page: Page) => page.evaluate(() => [
  localStorage.getItem('upc_v2'), localStorage.getItem('upc_v2_backup'),
]);

async function start(page: Page, raw: string | null, root = '/') {
  await page.setViewportSize({ width: 320, height: 650 });
  await page.addInitScript(now => {
    Date.now = () => now;
    window.setInterval = (() => 0) as unknown as typeof window.setInterval;
  }, now);
  if (raw !== null) {
    await page.goto(root + 'privacy.html');
    await page.evaluate(raw => localStorage.setItem('upc_v2', raw), raw);
  }
  await page.goto(root);
  await expect(button(page, 'Save game')).toBeVisible();
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
}

async function importDialog(page: Page) {
  await button(page, 'More actions').click();
  await button(page, 'Import save').click();
  const field = page.getByRole('textbox', { name: 'Save string', exact: true });
  await expect(field).toBeVisible();
  return field;
}

async function playAndSave(page: Page) {
  await button(page, 'Make Paperclip').click();
  await page.getByRole('button', { name: /^(Save game|Game saved)$/ }).click();
  await expect(button(page, 'Game saved')).toBeVisible();
}

test('download or preview the released save offline after both autosave slots have rotated', async ({ page }) => {
  const server = await preview({
    preview: { host: '127.0.0.1', port: 0, strictPort: true, open: false, headers: { 'Cache-Control': 'no-store' } },
  });
  try {
    await start(page, original, server.resolvedUrls!.local[0]);
    expect(await checkpoints(page)).toEqual([original, null]);
    for (let i = 0; i < 3; i++) await playAndSave(page);
  } finally {
    await server.close();
  }

  const before = await checkpoints(page);
  for (const record of before) {
    expect(JSON.parse(record!).state.clips).toBeGreaterThan(JSON.parse(original).state.clips);
  }
  await page.reload();
  const field = await importDialog(page);
  const download = page.waitForEvent('download');
  await button(page, 'Download pre-update save').click();
  const encoded = await readFile(await (await download).path(), 'utf8');
  expect(Buffer.from(encoded, 'base64').toString('utf8')).toBe(original);
  await expect(field).toHaveValue('');
  await button(page, 'Preview pre-update save').click();
  await expect(field).toHaveValue(encoded);
  await expect(page.getByRole('status')).toContainText('Importing replaces your current game');
  expect(await checkpoints(page)).toEqual(before);
  await button(page, 'Cancel').click();
  expect(await checkpoints(page)).toEqual(before);

  await importDialog(page);
  await button(page, 'Preview pre-update save').click();
  await button(page, 'Import').click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect(await checkpoints(page)).toEqual([original, before[0]]);
  await page.reload();
  await button(page, 'Save game').click();
  expect(await checkpoints(page)).toEqual([original, before[0]]);
});

// Wait for the database transaction as well as the UI. An absence assertion
// made before the asynchronous read finishes can miss an unwanted copy.
async function storedOriginal(page: Page) {
  return page.evaluate(() => new Promise<string | null>((resolve, reject) => {
    const request = indexedDB.open('paperclips-recovery', 1);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      const read = db.transaction('checkpoints').objectStore('checkpoints').get('before-2.0');
      read.onsuccess = () => resolve(read.result ?? null);
      read.onerror = () => reject(read.error);
      db.close();
    };
  }));
}

test('first launch of a new game stays free of pre-update saves after a reload', async ({ page }) => {
  await start(page, null);
  await playAndSave(page);
  await page.reload();
  await expect(page.locator('.header-clip-number')).toHaveText('1');
  expect(await storedOriginal(page)).toBeNull();
  await importDialog(page);
  await expect(button(page, 'Preview pre-update save')).toHaveCount(0);
});

test('an automatic new run keeps its original, and a confirmed reset clears it permanently', async ({ page }) => {
  const between = serializeSave({ ...makeInitialState(8), resetFlag: 1, prestigeU: 2, clips: 7345 }, now);
  await start(page, between);
  const [next] = await checkpoints(page);
  expect(JSON.parse(next!).state).toMatchObject({ clips: 0, prestigeU: 2 });
  expect(JSON.parse(next!).state.resetFlag).not.toBe(1);
  expect(await storedOriginal(page)).toBe(between);
  await importDialog(page);
  await button(page, 'Preview pre-update save').click();
  await expect(page.getByRole('status')).toContainText('A new run will begin');
  await button(page, 'Cancel').click();

  await button(page, 'More actions').click();
  page.once('dialog', dialog => dialog.accept());
  await button(page, 'Reset game').click();
  expect(await storedOriginal(page)).toBeNull();
  await playAndSave(page);
  await page.reload();
  await expect(page.locator('.header-clip-number')).toHaveText('1');
  expect(await storedOriginal(page)).toBeNull();
});

test('a deliberate preview wins over a pending file, even with downloads blocked', async ({ page }) => {
  await start(page, original);
  await page.setViewportSize({ width: 700, height: 320 });
  await playAndSave(page);
  const before = await checkpoints(page);
  const field = await importDialog(page);
  await page.evaluate(() => {
    File.prototype.text = () => new Promise(resolve => {
      window.addEventListener('finish-read', () => resolve('e30='), { once: true });
    });
    URL.createObjectURL = () => { throw new Error('Unavailable'); };
  });
  await page.getByLabel('Choose backup file').setInputFiles({
    name: 'slow.txt', mimeType: 'text/plain', buffer: Buffer.from('e30='),
  });
  await button(page, 'Preview pre-update save').click();
  const encoded = Buffer.from(original).toString('base64');
  await expect(field).toHaveValue(encoded);
  await page.evaluate(() => window.dispatchEvent(new Event('finish-read')));
  await expect(field).toHaveValue(encoded);
  await expect(button(page, 'Import')).toBeInViewport({ ratio: 1 });
  await expect(button(page, 'Cancel')).toBeInViewport({ ratio: 1 });
  await button(page, 'Download pre-update save').click();
  await expect(page.getByRole('alert')).toContainText('Download blocked');
  await expect(field).toHaveValue(encoded);
  await button(page, 'Cancel').click();
  expect(await checkpoints(page)).toEqual(before);
});

test('storage restrictions never block normal saves or the original two recovery slots', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(() => {
    Object.defineProperty(window, 'indexedDB', {
      get() { throw new DOMException('Disabled', 'SecurityError'); },
    });
  });
  await start(page, original);
  await playAndSave(page);
  const before = await checkpoints(page);
  expect(before[1]).toBe(original);
  await page.reload();
  await importDialog(page);
  await expect(button(page, 'Preview pre-update save')).toHaveCount(0);
  expect(await checkpoints(page)).toEqual(before);
  expect(errors).toEqual([]);
});
