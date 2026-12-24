import { expect, test, type Page } from '@playwright/test';
import { build, preview, type PreviewServer } from 'vite';
import { gzipSync, gunzipSync } from 'node:zlib';
import { makeInitialState } from '../../src/game/state';
import { serializeSave } from '../../src/game/saveCodec';

const dir = 'node_modules/.cloud-test';
const host = 'https://paperclipstest.supabase.co';
const save = (clips: number) => serializeSave({ ...makeInitialState(7), clips }, Date.now());
let server: PreviewServer;
test.beforeAll(async () => {
  await build({
    define: {
      'import.meta.env.VITE_SUPABASE_URL': JSON.stringify(host),
      'import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY': '"sb_publishable_testing"',
      'import.meta.env.VITE_SUPABASE_EMAIL_OTP': '"true"',
    },
    logLevel: 'error', build: { outDir: dir },
  });
  server = await preview({ build: { outDir: dir }, preview: { host: '127.0.0.1', port: 0 } });
});
test.afterAll(async () => { await server?.close(); });

async function start(page: Page, raw = save(43)) {
  const cloud = { requests: 0, writes: 0, current: '', revision: '', recentLogin: false };
  await page.route(host + '/**', async route => {
    cloud.requests++;
    const path = new URL(route.request().url()).pathname;
    const reply = (json: unknown) => route.fulfill({ json });
    if (path === '/auth/v1/otp') return reply({});
    if (path === '/auth/v1/verify') return reply({
      access_token: 'test-session', token_type: 'bearer', refresh_token: 'test-refresh', expires_in: 3600,
      user: { id: 'account-one', email: 'test@example.invalid' },
    });
    if (path === '/auth/v1/logout') return reply({});
    expect(route.request().headers().authorization).toBe('Bearer test-session');
    if (path.endsWith('/clip_delete_account')) return reply(cloud.recentLogin);
    if (path.endsWith('/clip_versions')) return reply(cloud.revision
      ? [{ slot: 0, revision: cloud.revision, receivedAt: new Date().toISOString() }] : []);
    if (path.endsWith('/clip_read')) return reply(gzipSync(cloud.current).toString('base64'));
    if (path.endsWith('/clip_write')) {
      const body = route.request().postDataJSON();
      if ((body.expected ?? '') !== cloud.revision) return route.fulfill({ body: 'null' });
      cloud.writes++;
      cloud.current = gunzipSync(Buffer.from(body.encoded, 'base64')).toString();
      cloud.revision = 'version-' + cloud.writes;
      return reply(cloud.revision);
    }
    throw new Error('Unexpected path ' + path);
  });
  const root = server.resolvedUrls!.local[0];
  await page.goto(root + 'privacy.html');
  await page.evaluate(value => localStorage.setItem('upc_v2', value), raw);
  await page.goto(root);
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  return cloud;
}

async function open(page: Page) {
  await page.locator('[data-header-actions]').click();
  await page.getByRole('button', { name: 'Cloud saves', exact: true }).click();
}

async function login(page: Page) {
  await open(page);
  await page.getByLabel('Email address').fill('test@example.invalid');
  await page.getByText('Email a code').click();
  await page.getByLabel('One-time code').fill('123456');
  await page.getByText('Sign in', { exact: true }).click();
  await expect(page.getByText('test@example.invalid')).toBeVisible();
}
const close = (page: Page) => page.getByRole('button', {name: 'Close', exact: true}).click();
const clips = (page: Page) => page.locator('.header-clip-number');
const saveButton = (page: Page) => page.locator('.header-save-btn').click();

test('configured guests play, save and reopen offline without contacting Supabase', async ({ page, context }) => {
  const cloud = await start(page);
  await context.setOffline(true);
  await page.reload();
  await expect(clips(page)).toHaveText('43');
  await page.getByRole('button', {name: 'Make Paperclip', exact: true}).click();
  await saveButton(page);
  await page.reload();
  await expect(clips(page)).toHaveText('44');
  expect(cloud.requests).toBe(0);
});

test('sign-in compares, restore is reversible after reload, and no upload is implied', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  const cloud = await start(page);
  cloud.revision = 'other';
  cloud.current = save(2345);
  await login(page);
  await expect(page.getByText('Load on this device')).toBeEnabled();
  await expect(clips(page)).toHaveText('43');
  expect(await page.locator('.cloud-dialog').evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  page.on('dialog', dialog => dialog.accept());
  await page.getByText('Load on this device').click();
  await expect(clips(page)).toHaveText('2.3 thousand');
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('upc_v2')!).state.clips)).toBe(2345);
  await page.reload();
  await open(page);
  await page.getByText('Restore previous device save').click();
  await expect(clips(page)).toHaveText('43');
  expect(cloud.writes).toBe(0);
});

test('explicit link survives reload, pushes manual saves and pauses on a stale revision', async ({ page }) => {
  const cloud = await start(page);
  await login(page);
  await page.getByRole('checkbox', { name: /After this transfer/ }).check();
  await page.getByText('Back up this game').click();
  await expect(page.getByText('Backed up to your account.')).toBeVisible();
  expect(JSON.parse(cloud.current).state.clips).toBe(43);
  await close(page);
  await page.reload();
  await expect.poll(() => cloud.requests).toBeGreaterThanOrEqual(6);
  await page.getByRole('button', {name: 'Make Paperclip', exact: true}).click();
  await saveButton(page);
  await expect.poll(() => cloud.writes).toBe(2);
  expect(JSON.parse(cloud.current).state.clips).toBe(44);
  cloud.revision = 'changed-on-phone';
  cloud.current = save(98);
  await saveButton(page);
  await expect(page.getByText(/Cloud progress changed/)).toBeVisible();
  expect(JSON.parse(cloud.current).state.clips).toBe(98);
  await expect(clips(page)).toHaveText('44');
});

test('a newer local version remains protected even with a valid remote save', async ({ page }) => {
  const protectedSave = JSON.stringify({ format: 'paperclips', version: 999, state: {} });
  const cloud = await start(page, protectedSave);
  cloud.revision = 'other';
  cloud.current = save(90);
  await login(page);
  await expect(page.getByText('Load on this device')).toBeDisabled();
  await expect(page.getByText('Replace cloud save')).toBeDisabled();
  expect(await page.evaluate(() => localStorage.getItem('upc_v2'))).toBe(protectedSave);
  expect(cloud.writes).toBe(0);
});

test('offline progress backs up after reconnect, but a reset disconnects the game', async ({ page, context }) => {
  const cloud = await start(page);
  await login(page);
  await page.getByRole('checkbox').check();
  await page.getByText('Back up this game').click();
  await expect(page.getByText('Backed up to your account.')).toBeVisible();
  await close(page);
  await context.setOffline(true);
  await page.waitForFunction(() => !navigator.onLine);
  await page.getByRole('button', {name: 'Make Paperclip', exact: true}).click();
  await saveButton(page);
  expect(cloud.writes).toBe(1);
  await context.setOffline(false);
  await expect.poll(() => cloud.writes).toBe(2);
  expect(JSON.parse(cloud.current).state.clips).toBe(44);
  await page.waitForFunction(() => localStorage.getItem('upc_cloud_link')?.includes('version-2'));
  page.on('dialog', dialog => dialog.accept());
  await page.locator('[data-header-actions]').click();
  await page.getByText('Reset game', { exact: true }).click();
  await expect(clips(page)).toHaveText('0');
  await saveButton(page);
  expect(await page.evaluate(() => localStorage.getItem('upc_cloud_link'))).toBeNull();
  await open(page);
  await expect(page.getByText('Load on this device')).toBeEnabled();
  expect(cloud.writes).toBe(2);
  expect(JSON.parse(cloud.current).state.clips).toBe(44);
});

test('the player cannot load or overwrite an unsupported remote checkpoint', async ({ page }) => {
  const cloud = await start(page);
  cloud.revision = 'future';
  cloud.current = JSON.stringify({ format: 'paperclips', version: 999, state: {} });
  await login(page);
  await expect(page.getByText(/can’t open that save/)).toBeVisible();
  await expect(page.getByText('Load on this device')).toHaveCount(0);
  await expect(page.getByText('Replace cloud save')).toHaveCount(0);
  await expect(clips(page)).toHaveText('43');
  expect(cloud.writes).toBe(0);
});

test('signing out leaves the current game local and revokes automatic uploads', async ({ page }) => {
  const cloud = await start(page);
  await login(page);
  await page.getByRole('checkbox').check();
  await page.getByText('Back up this game').click();
  await expect(page.getByText('Backed up to your account.')).toBeVisible();
  await page.getByText('Account options').click();
  await page.getByText('Sign out', { exact: true }).click();
  await expect(page.getByText('Email a code')).toBeVisible();
  await close(page);
  await saveButton(page);
  await page.reload();
  await expect(clips(page)).toHaveText('43');
  expect(await page.evaluate(() => localStorage.getItem('upc_cloud_link'))).toBeNull();
  expect(cloud.writes).toBe(1);
});

test('the minute timer uploads changed progress only after the player opts in', async ({ page }) => {
  // Fire just the minute timer without advancing gameplay or token expiry.
  await page.addInitScript(() => {
    const timers: Window = window;
    const schedule = timers.setInterval.bind(timers);
    timers.setInterval = (callback, delay, ...args) => {
      if (delay === 60_000 && typeof callback === 'function') {
        window.addEventListener('test-minute', () => callback(...args));
      }
      return schedule(callback, delay, ...args);
    };
  });
  const cloud = await start(page);
  await login(page);
  await page.getByRole('checkbox').check();
  await page.getByText('Back up this game').click();
  await expect(page.getByText('Backed up to your account.')).toBeVisible();
  await close(page);
  await page.getByRole('button', {name: 'Make Paperclip', exact: true}).click();
  expect(cloud.writes).toBe(1);
  await page.evaluate(() => window.dispatchEvent(new Event('test-minute')));
  await expect.poll(() => cloud.writes).toBe(2);
  expect(JSON.parse(cloud.current).state.clips).toBe(44);
});

test('account deletion requires a new login and preserves the local game', async ({ page }) => {
  const cloud = await start(page);
  await login(page);
  await page.getByText('Account options').click();
  page.on('dialog', dialog => dialog.accept());
  await page.getByText('Delete cloud account', { exact: true }).click();
  await expect(page.getByText(/Sign out, sign in again/)).toBeVisible();
  cloud.recentLogin = true;
  await page.getByText('Delete cloud account', { exact: true }).click();
  await expect(page.getByText('Email a code')).toBeVisible();
  await close(page);
  await page.reload();
  await expect(clips(page)).toHaveText('43');
});
