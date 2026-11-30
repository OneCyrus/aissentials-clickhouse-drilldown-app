# Contributing

## Setup

```bash
npm install
npm run dev          # build in watch mode into dist/
npm run typecheck && npm run lint && npm run test:ci && npm run build
```

`npm run e2e:up` builds the app and starts Grafana with the ClickHouse data source and `dist/` mounted as the app (see below).

## Testing

Behavior is tested in a browser against a real Grafana and ClickHouse; pure logic is tested in Jest. Most bugs show up as a panel without data, so a unit test that stubs the query would have to be told what the real answer is — and then breaks on every refactor. Write the browser test instead.

```bash
npm run e2e:up       # build, then docker compose up (Grafana on :3000, ClickHouse on :8123)
npm run e2e          # Playwright, from e2e/
npm run e2e:down     # stop and delete the volumes
```

`e2e/` holds one spec per exploration plus the app shell. They open the app with an explicit `var-ds` and time range (`openExploration` in `e2e/helpers.ts`) and assert on rendered values: the metric tiles, the seeded log lines, the trace drawer. `docker/clickhouse/init/02-seed.sql` is what they assert on; change the seed and `SEED` in `e2e/helpers.ts` together. `watchQueryFailures` fails a test when the app sends a query that errors, which is the most common symptom of a wrong SQL edit.

Keep in Jest what a browser cannot see: SQL builders (`sql.test.ts`), the JSON/Map attribute shapes no seed covers, data source lookup fallbacks, URL state, and stale-response races (`queryCost.test.ts`, `robustness.test.ts`).

`data-load-state="loading"` on `<LoadStatus>` is what `waitForLoad` waits on, so a page settles without sleeps.

## Loading data: one state machine per load

Every asynchronous load (a list, a tab's data, a count) follows the same rules, from `src/shared/load.tsx`:

- **One `LoadState` per load**, never a shared `loading` flag or `error` string: `{ status: 'loading' } | { status: 'done' } | { status: 'error', message }`. Two loads on one page get two states, so one cannot end the other's spinner or show its error.
- **One `LatestRequest` per load**, so a slow earlier response never overwrites a newer one:

  ```ts
  private groupsRequest = new LatestRequest();

  async loadGroups() {
    const isCurrent = this.groupsRequest.start();
    this.setState({ groupsLoad: LOADING });
    try {
      const rows = await runSql(this, sql);
      if (!isCurrent()) {
        return;
      }
      this.setState({ groups: rows, groupsLoad: DONE });
    } catch (error) {
      if (isCurrent()) {
        this.setState({ groupsLoad: loadFailed(error) });
      }
    }
  }
  ```

  Start the request before the first `await`, and check `isCurrent()` after each one.

- **Render with `<LoadStatus>`**, and show empty-state messages only when the status is `done`, never after an error:

  ```tsx
  <>
    <LoadStatus state={groupsLoad} loadingText="Loading label values…" errorTitle="Error while loading label values" />
    {groupsLoad.status === 'done' && !groups.length && <Alert severity="info" title="No label values." />}
  </>
  ```

  Pass `quietLoading` to keep the previous content on screen while reloading.

`LoadStatus` marks its element with `role="status"`, `aria-busy` and `data-load-state`. Screen readers announce loading and errors. Tests, scripts and agents can wait for a page to settle without sleeping:

```js
await page.waitForFunction(() => !document.querySelector('[data-load-state="loading"]'));
```

The tests in `e2e/` drive the real page, so a load is covered by asserting on what it renders. Use `waitForLoad` from `e2e/helpers.ts` when you add one.
