import { expect, test } from '@playwright/test';
import { expectQueriesSucceeded, openExploration, panelHeader, SEED, waitForLoad, watchQueryFailures } from './helpers';

test.describe('metrics exploration', () => {
  test('lists the metrics of the seeder and charts them', async ({ page }) => {
    const failures = watchQueryFailures(page);
    await openExploration(page, 'metrics');

    // One tile per metric the data source reports, straight from the metric tables.
    await expect(page.getByRole('button', { name: 'Select', exact: true })).toHaveCount(4);
    for (const metric of [...Object.values(SEED.metrics), 'container.memory.usage']) {
      await expect(page.getByText(metric, { exact: true })).toBeVisible();
    }

    // Every tile draws a series; a schema or SQL mismatch shows up as "No data" instead.
    await waitForLoad(page);
    await expect(page.getByText('No data')).toHaveCount(0);
    await expectQueriesSucceeded(failures);
  });

  test('quick search narrows the list and escape restores it', async ({ page }) => {
    await openExploration(page, 'metrics');
    await expect(page.getByRole('button', { name: 'Select', exact: true })).toHaveCount(4);

    const search = page.getByLabel('Quick search metrics');
    await search.fill('cpu');
    await expect(page.getByRole('button', { name: 'Select', exact: true })).toHaveCount(1);
    await expect(page.getByText(SEED.metrics.gauge, { exact: true })).toBeVisible();

    await search.press('Escape');
    await expect(page.getByRole('button', { name: 'Select', exact: true })).toHaveCount(4);
  });

  test('the metric type filter keeps only the selected types', async ({ page }) => {
    await openExploration(page, 'metrics');
    await expect(page.getByRole('button', { name: 'Select', exact: true })).toHaveCount(4);

    await page.getByRole('button', { name: 'Metric type filters' }).click();
    // Gauges are the two seeded gauge metrics; counters and histograms are filtered out.
    await page.getByRole('checkbox', { name: /^Gauge \(/ }).check();

    await expect(page.getByRole('button', { name: 'Select', exact: true })).toHaveCount(2);
    await expect(page.getByText(SEED.metrics.counter, { exact: true })).toHaveCount(0);
    await expect(page.getByText(SEED.metrics.histogram, { exact: true })).toHaveCount(0);
  });

  test('opening a metric loads its breakdown of real series', async ({ page }) => {
    const failures = watchQueryFailures(page);
    await openExploration(page, 'metrics');
    await panelHeader(page, SEED.metrics.gauge).getByRole('button', { name: 'Select', exact: true }).click();

    await expect(page).toHaveURL(new RegExp(`metric=${SEED.metrics.gauge}`));
    await expect(page.getByText(SEED.metrics.gauge, { exact: true }).first()).toBeVisible();
    // The breakdown lists the labels the metric carries; each one renders as a tile.
    await expect(page.getByRole('button', { name: 'Select', exact: true }).first()).toBeVisible();
    await waitForLoad(page);
    await expect(page.getByText('No data')).toHaveCount(0);
    await expectQueriesSucceeded(failures);
  });

  test('grouping by a label loads one grid per label value', async ({ page }) => {
    const failures = watchQueryFailures(page);
    await openExploration(page, 'metrics');

    await page.getByRole('button', { name: 'Group by labels' }).click();
    // Move off the rail button so its tooltip does not sit over the list.
    await page.mouse.move(800, 400);
    await page.getByRole('button', { name: 'ServiceName column' }).click();

    await expect(page).toHaveURL(/var-labelsWingman=ServiceName/);
    await expect(page.getByText('Grouped by')).toBeVisible();
    // Only frontend and checkout emit metrics; the seed leaves payments logs/traces only.
    for (const service of SEED.metricServices) {
      await expect(page.getByText(service, { exact: true }).first()).toBeVisible();
    }
    await waitForLoad(page);
    await expectQueriesSucceeded(failures);
  });
});
