import { expect, test } from '@playwright/test';
import { expectQueriesSucceeded, openExploration, panelHeader, SEED, waitForLoad, watchQueryFailures } from './helpers';

/** Opens the log lines of one service, where the level, field and line filters live. */
async function openServiceLogs(page: Parameters<typeof panelHeader>[0], service: string) {
  await panelHeader(page, service).getByRole('button', { name: 'Show logs' }).click();
  await expect(page).toHaveURL(/actionView=logs/);
}

test.describe('logs exploration', () => {
  test('lists one column per service with its log lines', async ({ page }) => {
    const failures = watchQueryFailures(page);
    await openExploration(page, 'logs');

    await expect(page.getByText('Showing 3 of 3')).toBeVisible();
    for (const service of SEED.services) {
      await expect(panelHeader(page, service)).toBeVisible();
    }
    // The bodies come from the seed, so this proves the lines are read from ClickHouse.
    await expect(page.getByText(SEED.logLines.info, { exact: false })).toBeVisible();
    await expect(page.getByText(SEED.logLines.warn, { exact: false }).first()).toBeVisible();
    await expect(page.getByText(SEED.logLines.error, { exact: false }).first()).toBeVisible();

    await waitForLoad(page);
    await expectQueriesSucceeded(failures);
  });

  test('the level filter keeps only the selected levels', async ({ page }) => {
    const failures = watchQueryFailures(page);
    await openExploration(page, 'logs');
    await openServiceLogs(page, SEED.services[1]);

    await page.getByPlaceholder('All levels').click();
    await page.getByRole('option', { name: 'error' }).click();

    await expect(page).toHaveURL(/levels=error/);
    await expect(page.getByText(SEED.logLines.error, { exact: false }).first()).toBeVisible();
    await expect(page.getByText(SEED.logLines.info, { exact: false })).toHaveCount(0);
    await expectQueriesSucceeded(failures);
  });

  test('a line filter narrows the lines to the matching text', async ({ page }) => {
    const failures = watchQueryFailures(page);
    await openExploration(page, 'logs');
    await openServiceLogs(page, SEED.services[1]);

    await page.getByPlaceholder('Filter logs by string').fill('cache miss');
    await page.getByPlaceholder('Filter logs by string').press('Enter');

    await expect(page).toHaveURL(/lineFilters=/);
    await expect(page.getByText(SEED.logLines.warn, { exact: false }).first()).toBeVisible();
    await expect(page.getByText(SEED.logLines.info, { exact: false })).toHaveCount(0);
    await expect(page.getByText(SEED.logLines.error, { exact: false })).toHaveCount(0);
    await expectQueriesSucceeded(failures);
  });

  test('the patterns tab clusters the log lines', async ({ page }) => {
    const failures = watchQueryFailures(page);
    await openExploration(page, 'logs');
    await openServiceLogs(page, SEED.services[1]);

    await page.getByRole('tab', { name: /Patterns/ }).click();

    await expect(page.getByRole('button', { name: 'Show sample lines' }).first()).toBeVisible();
    await expectQueriesSucceeded(failures);
  });
});
