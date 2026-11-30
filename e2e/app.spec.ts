import { expect, test } from '@playwright/test';
import { APP_PATH, DATASOURCE_UID, openExploration, SEED } from './helpers';

test.describe('app shell', () => {
  test('the app root opens the metrics exploration', async ({ page }) => {
    await page.goto(APP_PATH);

    await expect(page).toHaveURL(/\/metrics\?/);
    await expect(page.getByText(SEED.metrics.gauge, { exact: true })).toBeVisible();
  });

  test('the data source picker offers the provisioned ClickHouse data source', async ({ page }) => {
    await openExploration(page, 'metrics');
    await expect(page.getByText(SEED.metrics.gauge, { exact: true })).toBeVisible();

    await page.getByRole('combobox', { name: /Data source/i }).click();

    await expect(page.getByRole('option', { name: 'ClickHouse' })).toHaveCount(1);
  });

  test('the selected data source carries over to the other explorations', async ({ page }) => {
    await openExploration(page, 'metrics');
    await expect(page.getByText(SEED.metrics.gauge, { exact: true })).toBeVisible();

    await page.getByRole('link', { name: 'Logs', exact: true }).first().click();

    await expect(page).toHaveURL(/\/logs\?/);
    await expect(page).toHaveURL(new RegExp(`var-ds=${DATASOURCE_UID}`));
    // The logs exploration renders; its data assertions live in logs.spec.ts.
    await expect(page.getByRole('button', { name: 'Show logs' }).first()).toBeVisible();
  });
});
