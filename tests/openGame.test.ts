import { EventEmitter } from 'node:events';
import type { Page, Route } from '@playwright/test';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { openGame } from './browser/openGame';

const root = 'http://127.0.0.1:5173/';
const bufferError = 'net::ERR_NO_BUFFER_SPACE';

function navigation(options: {
  start?: string; browser?: string; url?: string; code?: string; headers?: boolean;
  navigation?: boolean; frame?: string; error?: string; responseStart?: number; method?: string;
} = {}) {
  const page = Object.assign(new EventEmitter(), {
    url: () => options.start ?? 'about:blank',
    context: () => ({ browser: () => ({ browserType: () => ({ name: () => options.browser ?? 'chromium' }) }) }),
    mainFrame: () => 'main',
    route: vi.fn(),
    unroute: vi.fn(),
    goto: vi.fn(),
    waitForURL: vi.fn(),
  });
  const fail = new Error(options.error ?? `page.goto: ${bufferError} at ${root}\nCall log:`);
  const reject = () => {
    if (options.headers) page.emit('response');
    page.emit('requestfailed', {
      url: () => options.url ?? root, method: () => options.method ?? 'GET',
      frame: () => options.frame ?? 'main', isNavigationRequest: () => options.navigation ?? true,
      failure: () => ({ errorText: options.code ?? bufferError }),
      timing: () => ({ responseStart: options.responseStart ?? -1 }),
    });
    throw fail;
  };
  page.goto.mockResolvedValue({ status: () => 200, url: () => root });
  return { page, reject, fail, open: () => openGame(page as unknown as Page) };
}

beforeEach(() => {
  vi.stubGlobal('process', Object.create(process, { platform: { value: 'win32' } }));
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

it('opens the app once and removes both listeners', async () => {
  const { page, open } = navigation();
  await open();
  expect(page.goto.mock.calls).toEqual([['/']]);
  expect(page.eventNames()).toEqual([]);
  expect(console.warn).not.toHaveBeenCalled();
});

it('waits for the Chromium error document before a single fresh connection', async () => {
  const { page, open, reject } = navigation();
  page.goto.mockImplementationOnce(reject);
  await open();
  expect(page.waitForURL).toHaveBeenCalledWith('chrome-error://chromewebdata/', { timeout: 3000 });
  expect(page.waitForURL.mock.invocationCallOrder[0]).toBeLessThan(page.goto.mock.invocationCallOrder[1]);
  expect(page.goto.mock.calls).toEqual([['/'], ['/']]);
  expect(console.warn).toHaveBeenCalledOnce();
  expect(page.eventNames()).toEqual([]);
});

it('propagates a second buffer failure', async () => {
  const { page, open, reject, fail } = navigation();
  page.goto.mockImplementation(reject);
  await expect(open()).rejects.toBe(fail);
  expect(page.goto).toHaveBeenCalledTimes(2);
});

it('requires a failed document request as well as the matching goto error', async () => {
  const { page, open, fail } = navigation();
  page.goto.mockRejectedValueOnce(fail);
  await expect(open()).rejects.toBe(fail);
  expect(page.goto).toHaveBeenCalledOnce();
});

it('cannot reconnect before Chromium commits its error page', async () => {
  const { page, open, reject } = navigation();
  const timeout = new Error('No error document');
  page.goto.mockImplementationOnce(reject);
  page.waitForURL.mockRejectedValueOnce(timeout);
  await expect(open()).rejects.toBe(timeout);
  expect(page.goto).toHaveBeenCalledOnce();
});

it.each([
  { start: root }, { browser: 'webkit' }, { method: 'POST' }, { url: root + 'src/main.tsx' }, { code: 'net::ERR_CONNECTION_REFUSED' },
  { headers: true }, { navigation: false }, { frame: 'iframe' }, { responseStart: 0 }, { error: 'page.goto: Timeout' },
])('passes through other failures unchanged (%j)', async options => {
  const { page, open, reject, fail } = navigation(options);
  page.goto.mockImplementationOnce(reject);
  await expect(open()).rejects.toBe(fail);
  expect(page.goto).toHaveBeenCalledOnce();
  expect(page.waitForURL).not.toHaveBeenCalled();
  expect(page.eventNames()).toEqual([]);
});

it('accepts a revalidated page only after the same context loaded the game and the shell rendered', async () => {
  const { page, open } = navigation({ browser: 'firefox', start: root });
  const context = page.context();
  page.context = () => context;
  const cached = { status: () => 304, url: () => root };
  const waitFor = vi.fn().mockResolvedValue(undefined);
  const locator = vi.fn(() => ({ waitFor }));
  Object.assign(page, { locator });
  page.goto.mockResolvedValueOnce(cached);
  await expect(open()).rejects.toThrow(/game document/);
  await open();
  page.goto.mockResolvedValue(cached);
  await open();
  expect(locator).toHaveBeenCalledWith('#root .header-save-btn');
  waitFor.mockRejectedValue(new Error('Missing game shell'));
  await expect(open()).rejects.toThrow('Missing game shell');
  expect(page.goto).toHaveBeenCalledTimes(4);
});

it('fails unexpected documents and HTTP errors immediately', async () => {
  for (const result of [null, { status: () => 500, url: () => root }, { status: () => 200, url: () => root + 'wrong' }]) {
    const { page, open } = navigation();
    page.goto.mockResolvedValueOnce(result);
    await expect(open()).rejects.toThrow(/game document/);
    expect(page.goto).toHaveBeenCalledOnce();
  }
});

async function assetRoute() {
  const { page, open } = navigation();
  await open();
  expect(page.route).toHaveBeenCalledOnce();
  expect(page.unroute.mock.calls).toEqual(page.route.mock.calls);
  expect(page.route.mock.invocationCallOrder[0]).toBeLessThan(page.goto.mock.invocationCallOrder[0]);
  expect(page.unroute.mock.invocationCallOrder[0]).toBeGreaterThan(page.goto.mock.invocationCallOrder[0]);
  const [matches, forward] = page.route.mock.calls[0] as [(url: URL) => boolean, (route: Route) => Promise<void>];
  const fulfill = vi.fn(), fallback = vi.fn();
  function send(type = 'script', method = 'GET') {
    return forward({
      request: () => ({
        url: () => root + 'src/main.tsx',
        headers: () => ({ accept: '*/*' }),
        method: () => method, resourceType: () => type,
      }),
      fulfill, fallback,
    } as unknown as Route);
  }
  return { matches, fulfill, fallback, send };
}

it.each(['true', undefined])('limits connection reuse to initial local assets in Windows Chromium (CI=%s)', async ci => {
  vi.stubEnv('CI', ci);
  const { matches, send, fallback } = await assetRoute();
  for (const asset of ['@vite/client', 'src/main.tsx', 'src/styles/index.css', 'node_modules/package.js?v=2']) {
    expect(matches(new URL(root + asset))).toBe(true);
  }
  for (const url of [root, root + 'sw.js', root + 'private', 'https://example.org/src/main.tsx',
    'http://127.0.0.1:4173/src/main.tsx', 'http://user@127.0.0.1:5173/src/main.tsx']) {
    expect(matches(new URL(url))).toBe(false);
  }
  const fetch = vi.fn();
  vi.stubGlobal('fetch', fetch);
  await send('document');
  await send('fetch');
  await send('script', 'POST');
  expect(fallback).toHaveBeenCalledTimes(3);
  expect(fetch).not.toHaveBeenCalled();

  for (const options of [{ start: root }, { browser: 'firefox' }, { browser: 'webkit' }]) {
    const { page, open } = navigation(options);
    await open();
    expect(page.route).not.toHaveBeenCalled();
  }
});

it.each(['linux', 'darwin'])('leaves Chromium in charge of all requests on %s', async platform => {
  vi.stubGlobal('process', Object.create(process, { platform: { value: platform } }));
  const { page, open } = navigation();
  await open();
  expect(page.goto.mock.calls).toEqual([['/']]);
  expect(page.route).not.toHaveBeenCalled();
  expect(page.unroute).not.toHaveBeenCalled();
  expect(page.eventNames()).toEqual([]);
});

it('forwards each response including errors without rewriting its bytes or following redirects', async () => {
  const { send, fulfill, fallback } = await assetRoute();
  const bytes = new Uint8Array([0, 255, 13, 10]);
  const headers = { 'content-type': 'application/octet-stream', 'cache-control': 'no-store' };
  const fetch = vi.fn();
  vi.stubGlobal('fetch', fetch);
  for (const [type, status] of [['script', 200], ['font', 404], ['stylesheet', 500]] as const) {
    fetch.mockResolvedValueOnce(new Response(bytes, { status, headers: { ...headers, connection: 'keep-alive' } }));
    await send(type);
    expect(fetch).toHaveBeenLastCalledWith(root + 'src/main.tsx', expect.objectContaining({
      headers: { accept: '*/*', 'accept-encoding': 'identity' }, redirect: 'manual',
    }));
    expect(fulfill).toHaveBeenLastCalledWith({ status, headers, body: Buffer.from(bytes) });
  }
  fetch.mockRejectedValueOnce(new Error('Connection failed'));
  await expect(send()).rejects.toThrow('Connection failed');
  expect(fetch).toHaveBeenCalledTimes(4);
  expect(fulfill).toHaveBeenCalledTimes(3);
  expect(fallback).not.toHaveBeenCalled();
});

it.each(['true', undefined])('removes the route on failed navigation without loading twice (CI=%s)', async ci => {
  vi.stubEnv('CI', ci);
  const { page, open, reject } = navigation({ headers: true });
  page.goto.mockImplementation(reject);
  await expect(open()).rejects.toThrow(bufferError);
  expect(page.goto).toHaveBeenCalledOnce();
  expect(page.route).toHaveBeenCalledOnce();
  expect(page.unroute.mock.calls).toEqual(page.route.mock.calls);
});
