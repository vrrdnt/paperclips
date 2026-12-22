import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests/browser',
  fullyParallel: true,
  // CI already splits the suite across machines. Avoid overlapping cold
  // module loads on the same Windows runner, and keep evidence on failure.
  workers: process.env.CI ? 1 : 2,
  use: {
    baseURL: 'http://127.0.0.1:5173',
    headless: true,
    trace: process.env.CI ? { mode: 'retain-on-failure', screenshots: false } : 'off',
  },
  webServer: {
    command: 'node --import tsx scripts/serveBrowserTests.ts',
    url: 'http://127.0.0.1:5173',
    reuseExistingServer: !process.env.CI,
  },
});
