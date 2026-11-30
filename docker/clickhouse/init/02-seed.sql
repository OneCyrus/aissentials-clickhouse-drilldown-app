-- Deterministic seed data for the end-to-end tests: three services, a handful of log templates,
-- a few traces with parents and errors, and gauge/sum/histogram metrics, all inside the last hour.
-- The e2e specs assert against these names and values, so keep them in sync.
-- Run on every stack start, so truncate first to stay idempotent.

TRUNCATE TABLE IF EXISTS otel.otel_logs;
TRUNCATE TABLE IF EXISTS otel.otel_traces;
TRUNCATE TABLE IF EXISTS otel.otel_traces_trace_id_ts;
TRUNCATE TABLE IF EXISTS otel.otel_metrics_gauge;
TRUNCATE TABLE IF EXISTS otel.otel_metrics_sum;
TRUNCATE TABLE IF EXISTS otel.otel_metrics_histogram;

INSERT INTO otel.otel_logs
    (Timestamp, TimestampTime, TraceId, SpanId, SeverityText, SeverityNumber, Body, ServiceName,
     ResourceAttributes, ScopeName, LogAttributes)
SELECT
    ts,
    toDateTime(ts),
    lower(hex(MD5(toString(intDiv(number, 20))))),
    substring(lower(hex(MD5(concat(toString(number), 'span')))), 1, 16),
    multiIf(number % 17 = 0, 'error', number % 5 = 0, 'warn', 'info'),
    multiIf(number % 17 = 0, toUInt8(17), number % 5 = 0, toUInt8(13), toUInt8(9)),
    multiIf(
        number % 17 = 0, 'checkout failed: connection refused to payments:8080',
        number % 5 = 0, concat('cache miss for key user-', toString(number)),
        concat('GET /api/orders/ord-', toString(1000 + number), ' completed in ', toString(20 + number % 80), ' ms')
    ),
    arrayElement(['frontend', 'checkout', 'payments'], (number % 3) + 1),
    map('service.namespace', 'shop', 'deployment.environment', 'production'),
    'seed',
    map('http.method', 'GET', 'http.route', '/api/orders')
FROM (SELECT now64(9) - toIntervalSecond(number * 12) AS ts, number FROM numbers(3000));

INSERT INTO otel.otel_traces
    (Timestamp, TraceId, SpanId, ParentSpanId, SpanName, SpanKind, ServiceName, ResourceAttributes,
     ScopeName, SpanAttributes, Duration, StatusCode, StatusMessage)
SELECT
    toDateTime64(now64(9) - toIntervalSecond(trace * 40), 9),
    lower(hex(MD5(toString(trace)))),
    substring(lower(hex(MD5(concat(toString(trace), '-', toString(span))))), 1, 16),
    if(span = 0, '', substring(lower(hex(MD5(concat(toString(trace), '-0')))), 1, 16)),
    arrayElement(['GET /api/orders', 'SELECT orders', 'POST /api/checkout', 'call payments'], toUInt8(span) + 1),
    if(span = 0, 'Server', 'Client'),
    arrayElement(['frontend', 'checkout', 'payments', 'frontend'], toUInt8(span) + 1),
    map('service.namespace', 'shop', 'deployment.environment', 'production'),
    'seed',
    map('http.method', arrayElement(['GET', 'SELECT', 'POST', 'POST'], toUInt8(span) + 1),
        'db.system', if(span = 1, 'clickhouse', '')),
    toUInt64((1 + (trace % 7)) * 1000000 + span * 1000 + (trace % 13) * 1000),
    if(trace % 10 = 0, 'Error', 'Ok'),
    if(trace % 10 = 0, 'upstream failed', '')
FROM (SELECT number AS trace FROM numbers(150))
ARRAY JOIN range(4) AS span;

INSERT INTO otel.otel_traces_trace_id_ts (TraceId, Start, End)
SELECT TraceId, min(toDateTime(Timestamp)), max(toDateTime(Timestamp)) + 1
FROM otel.otel_traces
GROUP BY TraceId;

INSERT INTO otel.otel_metrics_gauge
    (ResourceAttributes, ScopeName, ServiceName, MetricName, MetricDescription, MetricUnit, Attributes,
     StartTimeUnix, TimeUnix, Value)
SELECT
    map('service.namespace', 'shop'),
    'seed',
    'frontend',
    arrayElement(['system.cpu.utilization', 'container.memory.usage'], toUInt8(metric) + 1),
    arrayElement(['CPU utilization', 'Memory usage'], toUInt8(metric) + 1),
    arrayElement(['1', 'By'], toUInt8(metric) + 1),
    map('cpu', '0'),
    now64(9) - toIntervalHour(1),
    now64(9) - toIntervalSecond(number * 60),
    0.2 + (number % 10) / 50.0 + metric * 100
FROM numbers(60)
ARRAY JOIN range(2) AS metric;

INSERT INTO otel.otel_metrics_sum
    (ResourceAttributes, ScopeName, ServiceName, MetricName, MetricDescription, MetricUnit, Attributes,
     StartTimeUnix, TimeUnix, Value, AggregationTemporality, AggTemp, IsMonotonic)
SELECT
    map('service.namespace', 'shop'),
    'seed',
    'checkout',
    'http.server.requests',
    'Number of HTTP requests',
    '{request}',
    map('http.response.status_code', '200', 'http.method', 'GET'),
    now64(9) - toIntervalHour(1),
    now64(9) - toIntervalSecond(number * 60),
    toFloat64(number * 12 + 5),
    2,
    2,
    true
FROM numbers(60);

INSERT INTO otel.otel_metrics_histogram
    (ResourceAttributes, ScopeName, ServiceName, MetricName, MetricDescription, MetricUnit, Attributes,
     StartTimeUnix, TimeUnix, Count, Sum, BucketCounts, ExplicitBounds, Min, Max, AggregationTemporality)
SELECT
    map('service.namespace', 'shop'),
    'seed',
    'frontend',
    'http.server.request.duration',
    'Duration of HTTP server requests',
    's',
    map('http.request.method', 'GET', 'http.response.status_code', '200'),
    now64(9) - toIntervalHour(1),
    now64(9) - toIntervalSecond(number * 60),
    toUInt64(number * 10 + 10),
    toFloat64(number * 0.4 + 0.3),
    arrayMap(i -> toUInt64(number * 2 + i), range(11)),
    [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10],
    0.001,
    12.5,
    2
FROM numbers(60);
