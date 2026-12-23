import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests/production',
  workers: 1,
  use: {
    baseURL: 'http://127.0.0.1:4173',
    headless: true,
    trace: process.env.CI ? { mode: 'retain-on-failure', screenshots: false } : 'off',
  },
  webServer: {
    command: 'npm run preview -- --host 127.0.0.1 --port 4173 --strictPort',
    url: 'http://127.0.0.1:4173',
    reuseExistingServer: false,
  },
});
