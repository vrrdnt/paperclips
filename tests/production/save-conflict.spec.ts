import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { makeInitialState } from '../../src/game/state';
import { serializeSave } from '../../src/game/saveCodec';

const now = 1789200000000;
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const slots = (page: Page) => page.evaluate(() => [
  localStorage.getItem('upc_v2'), localStorage.getItem('upc_v2_backup'),
]);

test.beforeEach(async ({ context }) => {
  await context.addInitScript(now => {
    Date.now = () => now;
    window.setInterval = (() => 0) as unknown as typeof window.setInterval;
  }, now);
});

test('closing a stale tab preserves the newer save and offers an export', async ({ page, context }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto('/');
  await page.getByRole('button', { name: 'Make Paperclip', exact: true }).click();
  await page.locator('.header-save-btn').click();
  const other = await context.newPage();
  await other.goto('/');
  await expect(other.locator('.header-clip-number')).toHaveText('1');
  await other.getByRole('button', { name: 'Make Paperclip', exact: true }).click();
  await other.locator('.header-save-btn').click();
  await expect(other.locator('.header-clip-number')).toHaveText('2');
  const before = await slots(other);
  // Even a paused tab receives a storage event before its next save.
  await expect(page.getByRole('alert')).toContainText('Saving paused');
  page.once('dialog', dialog => dialog.dismiss());
  await page.locator('.header-save-btn').click();
  const warning = page.getByRole('alert');
  await expect(warning).toContainText('Saving paused');
  await expect(page.getByRole('button', { name: 'Save game' })).toHaveAccessibleDescription(/Saving paused/);
  await expect(warning.getByRole('button', { name: 'Export save' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.close({ runBeforeUnload: true });
  await expect.poll(() => page.isClosed()).toBe(true);
  expect(await slots(other)).toEqual(before);
  await other.reload();
  await expect(other.locator('.header-clip-number')).toHaveText('2');
  await expect(other.getByRole('alert')).toHaveCount(0);
  await button(other, 'More actions').click();
  await expect(button(other, 'Compare saves')).toHaveCount(0);
});

async function download(page: Page, name: string) {
  const download = page.waitForEvent('download');
  await button(page, name).click();
  const encoded = await readFile(await (await download).path(), 'utf8');
  return Buffer.from(encoded, 'base64').toString('utf8');
}

async function openDisplacedGame(old: Page, context: BrowserContext) {
  const base = { ...makeInitialState(42), clips: 4800 };
  const original = serializeSave(base, now);
  await old.goto('/privacy.html');
  await old.evaluate(raw => localStorage.setItem('upc_v2', raw), original);
  await old.goto('/');
  await old.waitForFunction(() => navigator.serviceWorker.controller !== null);
  const updated = await context.newPage();
  await updated.goto('/');
  for (let i = 0; i < 5; i++) await button(updated, 'Make Paperclip').click();
  await button(updated, 'Save game').click();
  const [saved] = await slots(updated);
  expect(JSON.parse(saved!).state.clips).toBe(4805);
  await updated.close();

  // Emulate the released app. It never compares checkpoints and can
  // overwrite BOTH normal slots after the updated window has closed.
  const stale = serializeSave({ ...base, clips: 4801 }, now + 1);
  await old.evaluate(raw => {
    localStorage.setItem('upc_v2', raw);
    localStorage.setItem('upc_v2_backup', raw);
  }, stale);
  await old.close();

  const page = await context.newPage();
  await page.setViewportSize({ width: 320, height: 600 });
  await page.goto('/');
  await button(page, 'Compare saves').click();
  const dialog = page.getByRole('dialog', { name: 'Compare saves' });
  await expect(dialog).toContainText('4,801 clips');
  await expect(dialog).toContainText('4,805 clips');
  expect(await slots(page)).toEqual([stale, stale]);
  return { page, original, saved, stale, dialog };
}

test('compare, download and exchange both games after an old release writes last', async ({ page: old, context }) => {
  const { page, dialog, original, saved, stale } = await openDisplacedGame(old, context);
  expect(await download(page, 'Download other save')).toBe(saved);
  expect(JSON.parse(await download(page, 'Download current game')).state.clips).toBe(4801);
  page.once('dialog', dialog => dialog.dismiss());
  await button(page, 'Import other save').click();
  await expect(dialog).toBeVisible();
  await button(page, 'Keep current game').click();
  expect(await slots(page)).toEqual([stale, stale]);
  await expect(button(page, 'More actions')).toBeFocused();

  // There can be progress in memory between saves. Keep it too.
  await button(page, 'Make Paperclip').click();
  await button(page, 'More actions').click();
  await button(page, 'Compare saves').click();
  await expect(dialog).toContainText('4,802 clips');
  await page.setViewportSize({ width: 670, height: 320 });
  await expect(button(page, 'Keep current game')).toBeInViewport({ ratio: 1 });
  await expect(button(page, 'Import other save')).toBeInViewport({ ratio: 1 });
  page.once('dialog', dialog => dialog.accept());
  await button(page, 'Import other save').click();
  await expect(dialog).toHaveCount(0);
  expect(JSON.parse((await slots(page))[0]!).state.clips).toBe(4805);

  // Rotate the normal backup and close the app again.
  for (let i = 0; i < 2; i++) {
    await button(page, 'Make Paperclip').click();
    await page.locator('.header-save-btn').click();
  }
  await page.reload();
  await expect(button(page, 'Save game')).toBeVisible();
  await expect(button(page, 'Compare saves')).toHaveCount(0);
  await button(page, 'More actions').click();
  await button(page, 'Compare saves').click();
  await expect(dialog).toContainText('4,807 clips');
  await expect(dialog).toContainText('4,802 clips');
  await page.goBack();
  await expect(dialog).toHaveCount(0);
  await button(page, 'More actions').click();
  await button(page, 'Import save').click();
  expect(await download(page, 'Download pre-update save')).toBe(original);
});

test('a failed import preserves both versions and the recovery copy', async ({ page: old, context }) => {
  const { page, dialog, saved, stale } = await openDisplacedGame(old, context);
  await page.evaluate(() => {
    const write = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key === 'upc_v2') throw new DOMException('Full', 'QuotaExceededError');
      write.call(this, key, value);
    };
  });
  page.once('dialog', dialog => dialog.accept());
  await button(page, 'Import other save').click();
  await expect(dialog.getByRole('alert')).toContainText('could not be saved');
  expect(await slots(page)).toEqual([stale, stale]);
  await page.reload();
  await button(page, 'More actions').click();
  await button(page, 'Compare saves').click();
  expect(await download(page, 'Download other save')).toBe(saved);
  await button(page, 'Keep current game').click();
  await button(page, 'More actions').click();
  page.once('dialog', dialog => dialog.accept());
  await button(page, 'Reset game').click();
  await expect(page.locator('.header-clip-number')).toHaveText('0');
  await page.reload();
  await button(page, 'More actions').click();
  await expect(button(page, 'Compare saves')).toHaveCount(0);
  await button(page, 'Import save').click();
  await expect(button(page, 'Preview pre-update save')).toHaveCount(0);
});

test('a single installed window avoids repeated recovery writes', async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  const shared = await page.evaluate(() => new Promise<boolean>(resolve => {
    const workers = navigator.serviceWorker;
    workers.addEventListener('message', function reply(event) {
      if (event.data?.type !== 'paperclips:entry') return;
      workers.removeEventListener('message', reply);
      resolve(event.data.shared);
    });
    workers.controller!.postMessage('paperclips:entry');
  }));
  expect(shared).toBe(false);
  await button(page, 'Make Paperclip').click();
  await button(page, 'Save game').click();
  await page.evaluate(() => {
    const transaction = IDBDatabase.prototype.transaction;
    IDBDatabase.prototype.transaction = function (...args) {
      if (this.name === 'paperclips-recovery') document.body.dataset.touched = 'yes';
      return transaction.apply(this, args);
    };
  });
  for (let i = 0; i < 3; i++) {
    await button(page, 'Make Paperclip').click();
    await page.locator('.header-save-btn').click();
  }
  expect(JSON.parse((await slots(page))[0]!).state.clips).toBe(4);
  expect(await page.locator('body').getAttribute('data-touched')).toBeNull();
  await page.reload();
  await button(page, 'More actions').click();
  await expect(button(page, 'Compare saves')).toHaveCount(0);
});

test('an unreadable alternate can only be downloaded, even if its timestamp looks newer', async ({ page }) => {
  const raw = JSON.stringify({ format: 'paperclips', version: 2, savedAt: now + 3000, future: true });
  await page.goto('/');
  await button(page, 'Make Paperclip').click();
  await button(page, 'Save game').click();
  const before = await slots(page);
  await page.evaluate(raw => new Promise<void>((resolve, reject) => {
    const request = indexedDB.open('paperclips-recovery', 1);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      const tx = db.transaction('checkpoints', 'readwrite');
      tx.objectStore('checkpoints').put(raw, 'other-save');
      tx.oncomplete = () => resolve();
      tx.onabort = () => reject(tx.error);
      db.close();
    };
  }), raw);
  await page.reload();
  await button(page, 'More actions').click();
  await button(page, 'Compare saves').click();
  await expect(page.getByRole('dialog')).toContainText('cannot read');
  await expect(button(page, 'Import other save')).toBeDisabled();
  expect(await download(page, 'Download other save')).toBe(raw);
  await button(page, 'Keep current game').click();
  expect(await slots(page)).toEqual(before);
});
