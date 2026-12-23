import { expect, type Page } from '@playwright/test';
import { test, type Origin } from './installed';
import { readFileSync } from 'node:fs';
import { ARTIFACTS } from '../../src/game/artifacts';
import { makeInitialState } from '../../src/game/state';
import { serializeSave, SAVE_VERSION } from '../../src/game/saveCodec';

async function offlineGame(page: Page, origin: Origin, primary: string, backup: string) {
  await page.addInitScript(() => {
    Date.now = () => 1789200000000;
    window.setInterval = (() => 0) as unknown as typeof window.setInterval;
  });
  const { root } = origin;
  await page.goto(root);
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  // Seed both records while the game is closed, with no live tab writing
  // a final beforeunload checkpoint over the test data.
  await page.goto(root + 'privacy.html');
  await page.evaluate(({ primary, backup }) => {
    localStorage.setItem('upc_v2', primary);
    localStorage.setItem('upc_v2_backup', backup);
  }, { primary, backup });
  await origin.disconnect();
  await page.goto(root);
}

test('the installed app can recover a backup offline without promoting an unusable primary', async ({ page, origin }) => {
  await page.setViewportSize({ width: 390, height: 700 });
  const state = { ...makeInitialState(7), clips: 42, ticks: 139 };
  const backup = serializeSave(state, 1789200000000);
  const damaged = JSON.stringify({ ...state, clips: 999, marketingLvl: 10000 });
  await offlineGame(page, origin, damaged, backup);
  const count = page.locator('.header-clip-number');
  const records = () => page.evaluate(() => [localStorage.getItem('upc_v2'), localStorage.getItem('upc_v2_backup')]);
  await expect(count).toHaveText('42');
  expect(await records()).toEqual([damaged, backup]);
  await page.getByRole('button', { name: 'Make Paperclip', exact: true }).click();
  await page.getByRole('button', { name: 'Save game', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Game saved', exact: true })).toBeVisible();
  const [primary, previous] = await records();
  expect(previous).toBe(backup);
  expect(JSON.parse(primary!).state).toMatchObject({ clips: 43, ticks: 139, marketingLvl: 1 });
  await page.reload();
  await expect(count).toHaveText('43');
  expect(await records()).toEqual([primary, backup]);
});

test('an older offline app keeps a newer save intact and can download its exact original', async ({ page, origin }) => {
  const original = JSON.stringify({ format: 'paperclips', version: SAVE_VERSION + 1,
    savedAt: 1789200000000, state: { clips: 15637, newField: '保存 📎' } });
  const backup = serializeSave({ ...makeInitialState(7), clips: 174 }, 1789200000000);
  await page.setViewportSize({ width: 320, height: 650 });
  await offlineGame(page, origin, original, backup);
  const warning = page.getByRole('alert').filter({ hasText: 'Saving paused' });
  const count = page.locator('.header-clip-number');
  await expect(warning).toContainText('previous backup');
  await expect(count).toHaveText('174');
  const download = warning.getByRole('button', { name: 'Download original save' });
  await expect(download).toBeInViewport();
  // A classic scrollbar can take part of the 320px viewport. Require
  // the warning and the rest of the page to fit the actual content area.
  expect(await page.evaluate(() => ({
    viewport: window.innerWidth,
    overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
  }))).toEqual({ viewport: 320, overflow: 0 });
  await page.getByRole('button', { name: 'Make Paperclip', exact: true }).click();
  await expect(count).toHaveText('175');
  const ready = page.waitForEvent('download');
  await download.click();
  const file = await ready;
  expect(Buffer.from(readFileSync(await file.path(), 'utf8'), 'base64').toString('utf8')).toBe(original);
  await page.reload();
  await expect(warning).toBeVisible();
  await expect(count).toHaveText('174');
  expect(await page.evaluate(() => [localStorage.getItem('upc_v2'), localStorage.getItem('upc_v2_backup')]))
    .toEqual([original, backup]);
});

test('the built offline app exposes the entire artifact collection inside the phone viewport', async ({ page, origin }) => {
  await page.setViewportSize({ width: 390, height: 700 });
  const state = JSON.parse(readFileSync('dev-saves/03-phase1-late.json', 'utf8'));
  state.collectedArtifacts = ARTIFACTS.map(artifact => artifact.id);
  await page.addInitScript(state => {
    if (!localStorage.getItem('upc_v2')) localStorage.setItem('upc_v2', JSON.stringify(state));
  }, state);
  await page.goto(origin.root);
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  await page.locator('.header-save-btn').click();
  await origin.disconnect();
  await page.reload();
  await page.getByRole('button', { name: 'Artifact map', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Artifact map' });
  await expect(dialog.locator('.artifact-item')).toHaveCount(32);
  const last = dialog.locator('.artifact-item').last();
  await last.scrollIntoViewIfNeeded();
  for (const element of [dialog, last, dialog.getByRole('button', { name: 'Close', exact: true })]) {
    const rect = (await element.boundingBox())!;
    expect(rect.y).toBeGreaterThanOrEqual(0);
    expect(rect.y + rect.height).toBeLessThanOrEqual(700);
  }
  await dialog.getByRole('searchbox', { name: 'Filter artifacts' }).fill('quark');
  await expect(dialog.locator('.artifact-item')).toHaveCount(1);
  await page.goBack();
  await expect(dialog).toHaveCount(0);
});

test('the built browser keeps running through twenty minutes of throttled background callbacks', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  const epoch = new Date('2026-09-20T00:00:00Z');
  await page.clock.install({ time: epoch });
  await page.clock.pauseAt(epoch);
  const original = JSON.parse(readFileSync('dev-saves/03-phase1-late.json', 'utf8'));
  await page.addInitScript(state => {
    localStorage.setItem('upc_v2', JSON.stringify({ format: 'paperclips', version: 1, savedAt: Date.now(), state }));
  }, original);
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Save game', exact: true })).toBeVisible();
  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'hidden' });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  for (let minute = 1; minute <= 20; minute++) {
    await page.clock.setSystemTime(new Date(epoch.getTime() + minute * 60000 - 50));
    await page.clock.runFor(50);
  }
  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'visible' });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await page.locator('.header-save-btn').click();
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('upc_v2')!));
  expect(saved.state.ticks).toBe(original.ticks + 120000);
  expect(saved.state.clips).toBeGreaterThan(original.clips);
  expect(saved.savedAt).toBe(epoch.getTime() + 20 * 60000);
  await page.getByRole('button', { name: 'Full history' }).click();
  await expect(page.getByRole('dialog', { name: 'Log history' }).getByText(/^Autonomous cycle/)).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('the built PWA reconciles a month once, capped by its purchased project', async ({ page, origin }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  const state = JSON.parse(readFileSync('dev-saves/03-phase1-late.json', 'utf8'));
  state.projectFlags[220] = 1;
  await page.addInitScript(state => {
    Date.now = () => 1789776000000;
    if (!localStorage.getItem('upc_v2')) localStorage.setItem('upc_v2', JSON.stringify({
      format: 'paperclips', version: 1, savedAt: Date.now() - 30 * 86400000, state,
    }));
  }, state);
  await page.goto(origin.root);
  await expect(page.getByText('Central coordination restored.', { exact: true })).toBeVisible();
  const returned = await page.evaluate(() => JSON.parse(localStorage.getItem('upc_v2')!));
  expect(returned.state.ticks).toBe(state.ticks + 30000);
  expect(returned.state.clips).toBeGreaterThan(state.clips);
  expect(returned.savedAt).toBe(1789776000000);
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  await origin.disconnect();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Save game', exact: true })).toBeVisible();
  await page.locator('.header-save-btn').click();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('upc_v2')!).state.ticks)).toBe(returned.state.ticks);
  expect(errors).toEqual([]);
});

test('the offline cache leaves query strings out of stored navigation URLs', async ({ page, origin }) => {
  await page.goto(origin.root);
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  await page.goto(origin.root + '?source=example');
  await expect(page.getByRole('button', { name: 'Make Paperclip', exact: true })).toBeVisible();
  const urls = await page.evaluate(async () => {
    const cacheNames = (await caches.keys()).filter(name => name.startsWith('paperclips-pwa-'));
    const keys = await Promise.all(cacheNames.map(async name => (await caches.open(name)).keys()));
    return keys.flat().map(request => request.url);
  });
  expect(urls).toContain(new URL('/', page.url()).href);
  expect(urls.some(url => new URL(url).search)).toBe(false);
  await origin.disconnect();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Make Paperclip', exact: true })).toBeVisible();
});

test('the built app retains progress and reloads without a network', async ({ page, origin }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(origin.root);
  const makeClip = page.getByRole('button', { name: 'Make Paperclip', exact: true });
  await makeClip.click();
  await page.getByRole('button', { name: 'Save game', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Game saved', exact: true })).toBeVisible();
  // Activation follows successful app-shell precaching, including built JS/CSS.
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  // The worker only handles navigation to the root with a query. A
  // plain fetch to this URL must lose its connection before the reload.
  const connected = () => page.evaluate(() =>
    fetch('/?connection-check', { cache: 'no-store' }).then(() => true, () => false));
  expect(await connected()).toBe(true);
  await origin.disconnect();
  expect(await connected()).toBe(false);
  await page.reload();
  await expect(makeClip).toBeVisible();
  await expect(page.locator('.header-clip-number')).toHaveText('1');
  await makeClip.click();
  await expect(page.locator('.header-clip-number')).toHaveText('2');
  expect(errors).toEqual([]);
});

test('the built Android app view retires old catch-up debt and pauses background production', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.clock.install({ time: new Date('2026-09-13T00:00:00Z') });
  await page.clock.pauseAt(new Date('2026-09-13T00:00:00Z'));
  const original = JSON.parse(readFileSync('dev-saves/03-phase1-late.json', 'utf8'));
  await page.addInitScript(state => {
    Object.defineProperty(document, 'referrer', { value: 'android-app://ps.papercli.app/' });
    localStorage.setItem('upc_v2', JSON.stringify({
      format: 'paperclips', version: 1, savedAt: Date.now() - 30 * 24 * 60 * 60 * 1000,
      state: { ...state, randomState: 123, catchUpTicksRemaining: 817200000 },
    }));
  }, original);
  await page.goto('/');
  const save = page.locator('.header-save-btn');
  await save.click();
  const restored = await page.evaluate(() => JSON.parse(localStorage.getItem('upc_v2')!).state);
  expect(restored.clips).toBe(original.clips);
  expect(restored.ticks).toBe(original.ticks);
  expect(restored.randomState).toBe(123);
  expect(restored).not.toHaveProperty('catchUpTicksRemaining');
  await expect(page.getByLabel('Catching up idle progress')).toHaveCount(0);
  await page.clock.runFor(500);
  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'hidden' });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  const paused = await page.evaluate(() => JSON.parse(localStorage.getItem('upc_v2')!).state);
  expect(paused.ticks).toBe(restored.ticks + 50);
  expect(paused.clips).toBeGreaterThan(restored.clips);
  await page.clock.runFor(3000);
  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'visible' });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await save.click();
  const returned = await page.evaluate(() => JSON.parse(localStorage.getItem('upc_v2')!).state);
  expect(returned).toEqual(paused);
  await page.clock.runFor(50);
  await save.click();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('upc_v2')!).state.ticks)).toBe(paused.ticks + 5);
  expect(errors).toEqual([]);
});

test('the built mobile PWA keeps sections and log usable offline', async ({ page, origin }) => {
  await page.setViewportSize({ width: 390, height: 700 });
  const fixture = readFileSync('dev-saves/06-phase3-space.json', 'utf8');
  await page.addInitScript(save => {
    if (!localStorage.getItem('upc_v2')) localStorage.setItem('upc_v2', save);
  }, fixture);
  await page.goto(origin.root);
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  await page.getByRole('tab', { name: 'Fleet' }).click();
  await expect(page.getByRole('tabpanel', { name: 'Fleet' })).toBeVisible();
  await page.getByRole('button', { name: 'Full history' }).click();
  await page.goBack();
  await expect(page.getByRole('dialog', { name: 'Log history' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Full history' })).toBeFocused();
  await expect(page.getByRole('tab', { name: 'Fleet' })).toHaveAttribute('aria-selected', 'true');
  await page.locator('.header-save-btn').click();
  const save = await page.evaluate(() => JSON.parse(localStorage.getItem('upc_v2')!));
  expect(save.state).not.toHaveProperty('selectedSection');
  expect(save.state).not.toHaveProperty('logExpanded');
  await origin.disconnect();
  await page.reload();
  await expect(page.getByRole('tab', { name: 'Production' })).toHaveAttribute('aria-selected', 'true');
  // Loading the actual face offline catches a missing font in the app-shell cache.
  expect(await page.evaluate(async () => {
    const faces = await document.fonts.load('14px "IBM Plex Mono"');
    return faces.length === 1 && faces[0].status === 'loaded';
  })).toBe(true);
  await page.getByRole('tab', { name: 'Computing' }).click();
  await expect(page.getByText('Quantum Computing', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Full history' }).click();
  await expect(page.getByRole('dialog', { name: 'Log history' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Full history' })).toBeFocused();
});


test('all five themes switch and persist in the built offline app', async ({ page, origin }) => {
  await page.setViewportSize({ width: 390, height: 700 });
  await page.goto(origin.root);
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  await page.locator('[data-header-actions]').click();
  await page.getByRole('combobox', { name: 'Theme', exact: true }).selectOption('phosphor');
  await origin.disconnect();
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'phosphor');
  expect(await page.evaluate(async () => {
    const faces = await document.fonts.load('14px "IBM Plex Mono"');
    return faces.length === 1 && faces[0].status === 'loaded';
  })).toBe(true);
  for (const theme of ['graphite', 'paper', 'phosphor', 'amber', 'blueprint']) {
    await page.locator('[data-header-actions]').click();
    await page.getByRole('combobox', { name: 'Theme', exact: true }).selectOption(theme);
    await page.keyboard.press('Escape');
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
    await expect(page.getByRole('button', { name: 'Make Paperclip', exact: true })).toBeVisible();
  }
});
