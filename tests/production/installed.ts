import { test as base } from '@playwright/test';
import { preview } from 'vite';

export interface Origin {
  root: string;
  stop: () => Promise<void>;
  disconnect: () => Promise<void>;
}

// A fresh loopback origin for each installed-app test. Disable normal
// HTTP caching so a reload after shutdown has to use the service worker.
export const test = base.extend<{ origin: Origin }>({
  origin: async ({ context, browserName }, use) => {
    const server = await preview({
      preview: {
        host: '127.0.0.1', port: 0, strictPort: true, open: false,
        headers: { 'Cache-Control': 'no-store' },
      },
    });
    let closing: Promise<void> | undefined;
    const stop = () => closing ??= server.close();
    // Keep the extra browser-level network block where supported.
    // WebKit's emulator rejects cached navigations and local file reads
    // before they reach the worker or the app. The origin is down on all engines.
    const disconnect = async () => {
      await stop();
      if (browserName !== 'webkit') await context.setOffline(true);
    };
    try {
      await use({ root: server.resolvedUrls!.local[0], stop, disconnect });
    } finally {
      await stop();
    }
  },
});
