const { defineConfig, devices } = require('@playwright/test');
const { environment } = require('./src/config/environment');

const isCI = Boolean(process.env.CI && process.env.CI !== 'false');

module.exports = defineConfig({
  testDir: './tests/ui',
  testMatch: '**/*.spec.js',
  fullyParallel: false,
  forbidOnly: isCI,
  workers: 2,
  retries: 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  outputDir: 'test-results/artifacts',
  reporter: [
    ['list'],
    ['html', { outputFolder: 'playwright-report', open: 'never' }],
    ['junit', { outputFile: 'test-results/junit.xml' }],
  ],
  use: {
    baseURL: environment.baseURL,
    actionTimeout: 10_000,
    navigationTimeout: 30_000,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'ui-chromium', use: { ...devices['Desktop Chrome'] } },
  ],
});
