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

test('an unreadable local game is identified on the first frame and downloadable before playing', async ({ page }) => {
  const raw = '{"format":"paperclips","version":1,"state":{"clips":8201,"name":"保存 📎';
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto('/privacy.html');
  await page.evaluate(value => localStorage.setItem('upc_v2', value), raw);
  await page.goto('/');
  const alert = page.getByRole('alert');
  await expect(alert).toContainText('Saving paused');
  await expect(button(page, 'Save game')).toHaveAccessibleDescription(/temporary/);
  await expect(alert.getByRole('button', { name: 'Export save' })).toHaveCount(0);
  await expect(button(page, 'Download original save')).toBeInViewport();
  expect(await download(page, 'Download original save')).toBe(raw);
  await button(page, 'Make Paperclip').click();
  page.once('dialog', dialog => dialog.dismiss());
  await button(page, 'Save game').click();
  await expect(alert).toContainText('temporary');
  expect(await slots(page)).toEqual([raw, null]);
  expect(await download(page, 'Download original save')).toBe(raw);
  await button(page, 'More actions').click();
  expect(JSON.parse(await download(page, 'Download backup')).state.clips).toBe(1);
  await page.reload();
  expect(await slots(page)).toEqual([raw, null]);
  await expect(page.locator('.header-clip-number')).toHaveText('0');
});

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

const sample = (clips: number) => serializeSave({ ...makeInitialState(42), clips }, now);
const spare = sample(1800);
const shared = sample(4100);
const priorRelease = sample(2100);

async function seedCopies(page: Page, copies: Record<string, string>, primary?: string, backup?: string) {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto('/privacy.html');
  await page.evaluate(({ copies, primary, backup }) => new Promise<void>((resolve, reject) => {
    if (primary) localStorage.setItem('upc_v2', primary);
    if (backup) localStorage.setItem('upc_v2_backup', backup);
    const request = indexedDB.open('paperclips-recovery', 1);
    request.onupgradeneeded = () => {
      const store = request.result.createObjectStore('checkpoints');
      for (const [key, value] of Object.entries(copies)) store.put(value, key);
    };
    request.onsuccess = () => { request.result.close(); resolve(); };
    request.onerror = () => reject(request.error);
  }), { copies, primary, backup });
}

async function readCopies(page: Page) {
  return page.evaluate(() => new Promise<Record<string, unknown>>((resolve, reject) => {
    const request = indexedDB.open('paperclips-recovery', 1);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      const transaction = db.transaction('checkpoints');
      const store = transaction.objectStore('checkpoints');
      const names = store.getAllKeys();
      const data = store.getAll();
      transaction.oncomplete = () => resolve(Object.fromEntries(names.result.map((key, i) => [key, data.result[i]])));
      transaction.onabort = () => reject(transaction.error);
      db.close();
    };
  }));
}

test('a missing pair keeps both recovery choices through a blank save and reload', async ({ page }) => {
  await seedCopies(page, { 'shared-session': shared, 'other-save': spare, 'before-2.0': priorRelease });
  await page.goto('/');
  await expect(button(page, 'Compare saves')).toBeVisible();
  expect(await slots(page)).toEqual([null, null]);
  await button(page, 'Save game').click();
  await page.reload();
  await button(page, 'Compare saves').click();
  const choose = page.getByRole('combobox', { name: 'Saved copy' });
  await expect(choose.locator('option')).toHaveCount(2);
  expect(await download(page, 'Download other save')).toBe(shared);
  await choose.selectOption({ index: 1 });
  expect(await download(page, 'Download other save')).toBe(spare);
  page.once('dialog', dialog => dialog.accept());
  await button(page, 'Import other save').click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect(JSON.parse((await slots(page))[0]!).state.clips).toBe(1800);
  await button(page, 'Make Paperclip').click();
  await page.locator('.header-save-btn').click();
  await page.reload();
  expect(await readCopies(page)).toMatchObject({ 'earlier-save': shared, 'before-2.0': priorRelease });
  await expect(button(page, 'Compare saves')).toHaveCount(0);
  expect(JSON.parse((await slots(page))[0]!).state.clips).toBe(1801);
});

for (const [reason, raw, fallback] of [
  ['damaged', '{"state":', null],
  ['newer', JSON.stringify({ format: 'paperclips', version: 88, state: { clips: 8044 } }), sample(3966)],
] as const) {
  test(`a ${reason} record allows inspection without retiring the unchosen game after a swap`, async ({ page }) => {
    const original = { 'shared-session': shared, 'other-save': spare, 'before-2.0': priorRelease };
    await seedCopies(page, original, raw, fallback ?? undefined);
    await page.goto('/');
    const warning = page.getByRole('alert');
    await expect(warning.getByRole('button', { name: 'Compare saves' })).toBeVisible();
    expect(await download(page, 'Download original save')).toBe(raw);
    await button(page, 'Compare saves').click();
    expect(await download(page, 'Download other save')).toBe(shared);
    expect(await slots(page)).toEqual([raw, fallback]);
    expect(await readCopies(page)).toEqual(original);
    page.once('dialog', dialog => dialog.accept());
    await button(page, 'Import other save').click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(warning).toHaveCount(0);
    expect((await slots(page))[1]).toBe(raw);
    await button(page, 'Make Paperclip').click();
    await page.locator('.header-save-btn').click();
    await page.reload();
    await expect(page.locator('.header-clip-number')).toBeVisible();
    await expect.poll(async () => (await readCopies(page))['earlier-save']).toBe(spare);
    await expect(button(page, 'Compare saves')).toHaveCount(0);
    await button(page, 'More actions').click();
    await button(page, 'Compare saves').click();
    const choose = page.getByRole('combobox', { name: 'Saved copy' });
    await choose.selectOption({ index: 1 });
    expect(await download(page, 'Download other save')).toBe(spare);
    expect(JSON.parse((await slots(page))[0]!).state.clips).toBe(4101);
    if (fallback) expect((await slots(page))[1]).toBe(raw);
  });
}

test('a lone pre-update record is offered without automatically importing it', async ({ page }) => {
  await seedCopies(page, { 'before-2.0': priorRelease });
  await page.goto('/');
  await button(page, 'Compare saves').click();
  await expect(page.getByRole('heading', { name: 'Pre-update copy' })).toBeVisible();
  expect(await download(page, 'Download other save')).toBe(priorRelease);
  await button(page, 'Keep current game').click();
  expect(await slots(page)).toEqual([null, null]);
  await button(page, 'Save game').click();
  await page.reload();
  await expect(page.locator('.header-clip-number')).toHaveText('0');
  expect((await readCopies(page))['before-2.0']).toBe(priorRelease);
  await expect(button(page, 'Compare saves')).toHaveCount(0);
});

test('a failed recovery transaction cannot overwrite the unexamined session on the next save', async ({ page }) => {
  await seedCopies(page, { 'shared-session': shared });
  await page.addInitScript(() => {
    const remove = IDBObjectStore.prototype.delete;
    IDBObjectStore.prototype.delete = function (key) {
      const request = remove.call(this, key);
      if (this.transaction.db.name === 'paperclips-recovery' && key === 'shared-session') {
        request.onsuccess = () => {
          document.body.dataset.failedArchive = 'yes';
          this.transaction.abort();
        };
      }
      return request;
    };
  });
  await page.goto('/');
  await expect(page.locator('body')).toHaveAttribute('data-failed-archive', 'yes');
  await button(page, 'Save game').click();
  await expect(button(page, 'Game saved')).toBeVisible();
  expect(await readCopies(page)).toEqual({ 'shared-session': shared });
});

test('a blocked launch cannot consume the first readable pre-update checkpoint', async ({ page }) => {
  await page.goto('/privacy.html');
  await page.evaluate(() => localStorage.setItem('upc_v2', '{incomplete'));
  await page.goto('/');
  await expect(button(page, 'Download original save')).toBeVisible();
  await button(page, 'More actions').click();
  await button(page, 'Import save').click();
  await expect(button(page, 'Cancel')).toBeVisible();
  await page.goto('/privacy.html');
  await page.evaluate(raw => localStorage.setItem('upc_v2', raw), priorRelease);
  await page.goto('/');
  await expect(page.locator('.header-clip-number')).toBeVisible();
  expect((await readCopies(page))['before-2.0']).toBe(priorRelease);
});
