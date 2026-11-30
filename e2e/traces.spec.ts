import { expect, test } from '@playwright/test';
import { expectQueriesSucceeded, openExploration, SEED, waitForLoad, watchQueryFailures } from './helpers';

test.describe('traces exploration', () => {
  test('breaks spans down by resource attribute over the seeded traces', async ({ page }) => {
    const failures = watchQueryFailures(page);
    await openExploration(page, 'traces');

    // The RED panels and the attribute list come from the span table.
    await expect(page.getByText('Span rate', { exact: true })).toBeVisible();
    await expect(page.getByText('Errors rate', { exact: true })).toBeVisible();
    await expect(page.getByText('Histogram by duration', { exact: true })).toBeVisible();
    await expect(page.getByText('resource.service.name', { exact: true })).toBeVisible();

    // The seeder's services show up as breakdown values once the spans are read.
    await expect(page.getByText(SEED.services[1], { exact: true }).first()).toBeVisible();
    await waitForLoad(page);
    await expectQueriesSucceeded(failures);
  });

  test('the primary signal switch changes the spans that are read', async ({ page }) => {
    const failures = watchQueryFailures(page);
    await openExploration(page, 'traces');
    const allSpans = page.getByRole('radio', { name: 'All spans' });
    await expect(allSpans).not.toBeChecked();

    await allSpans.check();

    await expect(allSpans).toBeChecked();
    await expect(page.getByText(SEED.services[0], { exact: true }).first()).toBeVisible();
    await expectQueriesSucceeded(failures);
  });

  test('a trace ID opens the trace in a drawer', async ({ page }) => {
    const failures = watchQueryFailures(page);
    await openExploration(page, 'traces');

    await page.getByPlaceholder('Enter an ID and press Enter').fill(SEED.traceId);
    await page.getByPlaceholder('Enter an ID and press Enter').press('Enter');

    await expect(page.getByText(`View trace ${SEED.traceId}`)).toBeVisible();
    // The four seeded spans of the trace, read from the span table by trace ID.
    await expect(page.getByText(SEED.traceSpan, { exact: false }).first()).toBeVisible();
    await expectQueriesSucceeded(failures);
  });
});
