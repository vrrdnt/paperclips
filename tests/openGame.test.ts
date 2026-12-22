import { EventEmitter } from 'node:events';
import type { Page } from '@playwright/test';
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
afterEach(() => { vi.unstubAllGlobals(); });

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

it('fails unexpected documents and HTTP errors immediately', async () => {
  for (const result of [null, { status: () => 500, url: () => root }, { status: () => 200, url: () => root + 'wrong' }]) {
    const { page, open } = navigation();
    page.goto.mockResolvedValueOnce(result);
    await expect(open()).rejects.toThrow(/game document/);
    expect(page.goto).toHaveBeenCalledOnce();
  }
});
