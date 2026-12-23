import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: 'e2e',
  forbidOnly: Boolean(process.env.CI),
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: 'http://127.0.0.1:4173',
    screenshot: 'only-on-failure',
    launchOptions: { executablePath: process.env.CHROMIUM_PATH },
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1360, height: 860 } } },
    { name: 'phone', use: { ...devices['Pixel 7'] } },
  ],
  webServer: [
    { command: 'node e2e/servers.mjs', url: 'http://127.0.0.1:5010/health', reuseExistingServer: !process.env.CI },
    { command: 'npm run build && npm run preview', url: 'http://127.0.0.1:4173', env: { NOTEBOOK_API: 'http://127.0.0.1:5010' }, reuseExistingServer: !process.env.CI },
  ],
});
