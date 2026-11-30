import { request } from '@playwright/test';

const baseURL = process.env.GRAFANA_URL ?? 'http://localhost:3000';
const WAIT_MS = 240_000;

/**
 * Grafana installs the ClickHouse data source plugin on its first start, which takes a minute or
 * two, so wait for it instead of letting every spec fail on a connection error.
 */
export default async function globalSetup() {
  const context = await request.newContext({ baseURL });
  const deadline = Date.now() + WAIT_MS;
  let lastError = 'no attempt made';
  while (Date.now() < deadline) {
    try {
      const response = await context.get('/api/health', { timeout: 5_000 });
      if (response.ok()) {
        await context.dispose();
        return;
      }
      lastError = `HTTP ${response.status()}`;
    } catch (error) {
      lastError = error instanceof Error ? error.message : String(error);
    }
    await new Promise((resolve) => setTimeout(resolve, 2_000));
  }
  await context.dispose();
  throw new Error(
    `Grafana at ${baseURL} did not become ready within ${WAIT_MS / 1000}s (${lastError}). ` +
      'Start the stack with `npm run e2e:up`, or set GRAFANA_URL to a running instance.'
  );
}
