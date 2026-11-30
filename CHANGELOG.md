# Changelog

Every change to `main` is released as a patch version; the release notes on GitHub list its commits. This file summarizes notable changes.

## 0.1.15 to 0.1.22

### Names

- The app is named **ClickHouse Drilldown** (the vendor stays AIssentials).

### Data sources

- Each page offers the data sources set up for its signal, so Metrics no longer lists the logs or traces source; only when none is set up for the signal does it fall back to the general ones.
- The related logs view keeps its data source in the URL even when it is the default one, so a shared link does not depend on the order of the reader's data sources.

### Faster queries

- Patterns: the chart is built from the pattern list instead of two more scans of the logs with six regular expressions per row.
- Traces: the comparison scans the span set once.
- Metrics: the label names of "Group by labels" load only while that section is open, and only again when the data source, filters or time range changed.
- Grafana cancels a request that a newer one supersedes.

### Errors and URL state

- A failed label, field or attribute lookup shows its error in the sidebar or tab where the data is missing, without blocking the page.
- A failed query shows the database's message instead of the HTTP status.
- Unknown tabs, signals, layouts, sorts and aggregations fall back to the default instead of rendering an empty page.

### Labels and units

- Labels of different sources that share a key (`server.port` as a resource and as a data point attribute) get their source in the title.
- A metric keeps its unit and description when only some of its rows have one.
- The errors panel says "No errors in this range" instead of "No data".

## 0.1.2 to 0.1.14

### Names

- The app is named **ClickHouse** and its pages **Metrics**, **Logs** and **Traces**.

### Data sources and tables

- Metric tables are resolved like the ClickHouse data source does: only existing tables are queried, the older `otel_metrics_exponential_histogram` table is found, and a database without metric tables says so instead of failing every query.
- Data sources of a ClickHouse plugin installed under a fork's plugin id are listed and usable.
- Metrics tables with JSON attribute columns (the exporter's `json: true`) work; before, every metrics query failed on them.

### Faster queries

- Logs: the time range is filtered on the table's partition column when the data source names one, so ClickHouse reads only the partitions in range.
- Logs: the landing page runs one query per kind for all tiles (3 queries instead of two per tile).
- Traces: the trace view is bounded with the exporter's trace-id index.

### Loading and errors

- Every load has its own loading and error state: no spinner stuck after clearing "Group by", no error left over after a successful reload, no "No data" under an error.
- A slow response for earlier filters, a previous tab or a previous grouping no longer overwrites the newer one.
- Screen readers announce loading and errors.

## 0.1.1

- The pages are named **Metrics (ClickHouse)**, **Logs (ClickHouse)** and **Traces (ClickHouse)**, and all three are listed in the menu.
- The pages can be shown directly in Grafana's Drilldown menu section with `[navigation.app_standalone_pages]`.

## 0.1.0

First release: Metrics, Logs and Traces Drilldown for OpenTelemetry data in ClickHouse.
