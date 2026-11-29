import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: './tests/e2e',
  timeout: 120000,
  expect: { timeout: 20000 },
  workers: 1,
  use: {
    actionTimeout: 15000,
    navigationTimeout: 30000,
    baseURL: process.env.HYDROLOO_TEST_URL || 'http://127.0.0.1:4179',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  reporter: 'list',
});
