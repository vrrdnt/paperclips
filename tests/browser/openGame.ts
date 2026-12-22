import type { Page, Request, Route } from '@playwright/test';

const devRoot = 'http://127.0.0.1:5173/';
const noBuffer = 'net::ERR_NO_BUFFER_SPACE';

function devAsset(url: URL) {
  return url.origin + '/' === devRoot && !url.username && !url.password &&
    (url.pathname.startsWith('/src/') || url.pathname.startsWith('/node_modules/') || url.pathname === '/@vite/client');
}

// Windows can refuse a new socket for the entry script even after the
// document arrived. Reuse Node's connections to the same Vite process
// across isolated pages. No response cache, fallback content or retries.
async function forwardAsset(route: Route) {
  const request = route.request();
  if (request.method() !== 'GET' || !['script', 'stylesheet', 'font'].includes(request.resourceType())) {
    return route.fallback();
  }
  const response = await fetch(request.url(), {
    headers: { ...request.headers(), 'accept-encoding': 'identity' },
    redirect: 'manual', signal: AbortSignal.timeout(10_000),
  });
  const headers = new Headers(response.headers);
  headers.delete('connection');
  headers.delete('keep-alive');
  headers.delete('transfer-encoding');
  return route.fulfill({
    status: response.status, headers: Object.fromEntries(headers), body: Buffer.from(await response.arrayBuffer()),
  });
}

async function loadDocument(page: Page) {
  const response = await page.goto('/');
  if (response?.status() !== 200 || response.url() !== devRoot) {
    throw new Error(`Expected the game document at ${devRoot}, got ${response?.status()} ${response?.url()}`);
  }
}

/** Start the real development app. A Windows runner occasionally rejects
 * Chromium's first loopback connection before even receiving headers.
 * Never repeat an application load, an assertion, or an entire test. */
export async function openGame(page: Page): Promise<void> {
  if (process.platform !== 'win32' || page.url() !== 'about:blank' ||
      page.context().browser()?.browserType().name() !== 'chromium') {
    return loadDocument(page);
  }
  if (!process.env.CI) return openWindowsPage(page);
  await page.route(devAsset, forwardAsset);
  try {
    await openWindowsPage(page);
  } finally {
    await page.unroute(devAsset, forwardAsset);
  }
}

async function openWindowsPage(page: Page) {
  let receivedResponse = false;
  let refused = false;
  const received = () => { receivedResponse = true; };
  const failed = (request: Request) => {
    refused = request.url() === devRoot && request.isNavigationRequest() && request.method() === 'GET' &&
      request.failure()?.errorText === noBuffer && request.timing().responseStart === -1 && request.frame() === page.mainFrame();
  };
  page.on('requestfailed', failed);
  page.on('response', received);
  try {
    return await loadDocument(page);
  } catch (error) {
    if (receivedResponse || !refused || !(error instanceof Error) ||
        error.message.split(/\r?\n/, 1)[0] !== `page.goto: ${noBuffer} at ${devRoot}`) throw error;
  } finally {
    page.off('requestfailed', failed);
    page.off('response', received);
  }

  // Chromium commits its internal error page after goto rejects. Navigating
  // before then races that commit. Leave page errors and tracing intact.
  console.warn(`Windows rejected the initial connection to ${devRoot} (${noBuffer}). Reconnecting once.`);
  await page.waitForURL('chrome-error://chromewebdata/', { timeout: 3000 });
  return loadDocument(page);
}
