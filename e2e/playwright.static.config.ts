import { defineConfig, devices } from '@playwright/test';

// Versión sin servidor (GitHub Pages): STATIC_URL apunta a la web publicada o servida en local.
export default defineConfig({
  testDir: './tests-static',
  timeout: 180_000,
  expect: { timeout: 90_000 },
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  use: {
    baseURL: process.env.STATIC_URL ?? 'http://127.0.0.1:8098/AprendeAProgramar/',
    locale: 'es-ES',
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'], viewport: { width: 1366, height: 860 } } }],
});
