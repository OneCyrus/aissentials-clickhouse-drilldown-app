import { defineConfig, devices } from '@playwright/test';

/**
 * Runs the end-to-end specs against the stack in docker-compose.yaml: Grafana with this app,
 * provisioned with a ClickHouse data source, on a deterministically seeded OpenTelemetry database.
 * Start it with `npm run e2e:up`, then run the specs with `npm run e2e`.
 * GRAFANA_URL points the specs at another instance; GRAFANA_USER/GRAFANA_PASSWORD log in to one
 * that does not allow anonymous access.
 */
const baseURL = process.env.GRAFANA_URL ?? 'http://localhost:3000';

export default defineConfig({
  testDir: './e2e',
  // The specs read the same seeded data and never change it, so they can share one worker: the
  // Grafana and ClickHouse containers are the bottleneck, not the browser.
  fullyParallel: false,
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  timeout: 90_000,
  expect: { timeout: 20_000 },
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : [['list']],
  use: {
    baseURL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'off',
  },
  globalSetup: './e2e/global-setup.ts',
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'], viewport: { width: 1600, height: 1000 } } }],
});
