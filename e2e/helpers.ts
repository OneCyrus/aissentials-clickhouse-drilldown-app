import { expect, Page } from '@playwright/test';

/** The app is mounted at its plugin id; each exploration is its own page. */
export const APP_PATH = '/a/aissentials-clickhousedrilldown-app';
export const DATASOURCE_UID = 'clickhouse-otel';

/** What docker/clickhouse/init/02-seed.sql writes; the specs assert on these values. */
export const SEED = {
  services: ['checkout', 'frontend', 'payments'],
  /** Only these two emit metrics in the seed; payments has logs and traces only. */
  metricServices: ['frontend', 'checkout'],
  metrics: {
    gauge: 'system.cpu.utilization',
    counter: 'http.server.requests',
    histogram: 'http.server.request.duration',
  },
  logLines: {
    info: 'GET /api/orders/ord-1001 completed in 21 ms',
    warn: 'cache miss for key user-',
    error: 'checkout failed: connection refused to payments:8080',
  },
  /** Trace 0 of the seed: lower(hex(MD5('0'))), with four spans and status Error. */
  traceId: 'cfcd208495d565ef66e7dff9f98764da',
  traceSpan: 'SELECT orders',
};

export type Exploration = 'metrics' | 'logs' | 'traces';

/**
 * Opens an exploration with the data source and a time range that covers the seed, so a spec never
 * depends on the dashboards' defaults.
 */
export async function openExploration(page: Page, exploration: Exploration, range = 'now-1h') {
  const params = new URLSearchParams({ 'var-ds': DATASOURCE_UID, from: range, to: 'now' });
  await page.goto(`${APP_PATH}/${exploration}?${params}`);
}

/**
 * Collects ClickHouse queries that failed. Every read goes through the data source, so a rendering
 * problem shows up here first and with a real message.
 */
export function watchQueryFailures(page: Page): string[] {
  const failures: string[] = [];
  page.on('response', (response) => {
    if (!response.url().includes('/api/ds/query') || response.status() < 400) {
      return;
    }
    failures.push(`HTTP ${response.status()}`);
  });
  return failures;
}

export async function expectQueriesSucceeded(failures: string[]) {
  expect(failures, 'ClickHouse queries sent by the app').toEqual([]);
}

/** Panel headers carry their title in the test id (`data-testid Panel header <title>`). */
export function panelHeader(page: Page, title: string) {
  return page.getByTestId(`data-testid Panel header ${title}`);
}

/** The page shows a loading placeholder until the first query returns; wait for it to go away. */
export async function waitForLoad(page: Page) {
  await expect(page.locator('[data-load-state="loading"]')).toHaveCount(0);
  await expect(page.getByText('Loading', { exact: false })).toHaveCount(0);
}
