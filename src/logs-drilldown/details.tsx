import React from 'react';
import {
  PanelBuilders,
  SceneByFrameRepeater,
  SceneCSSGridLayout,
  SceneDataNode,
  SceneFlexItem,
  SceneFlexLayout,
  SceneObject,
  VizPanel,
} from '@grafana/scenes';
import { Button } from '@grafana/ui';
import {
  Format,
  levelColors,
  panelQueryRunner,
  queryRunner,
  SeriesSort,
  seriesName,
  SignalSource,
  splitSeriesData,
  sqlQuery,
} from '../shared';
import { ALL } from './LogsExplorationView';
import { namedSeries, stackedBars } from './panels';
import { ALL_FILTERS, keyDisplayName, logLinesSql, volumeByLevelSql, volumeByValueSql } from './sql';

/** The Logs tab's line view, or the same lines as a table. */
export type Visualization = 'logs' | 'table';

/** A label or field of the logs table with its number of distinct values. */
export interface DetectedKey {
  key: string;
  cardinality: number;
}

/** The Logs tab: the volume by level, then the lines (or a table of them). */
export const logsTabPanel = (source: SignalSource, visualization: Visualization): SceneObject => {
  const volume = stackedBars(
    namedSeries(queryRunner([sqlQuery('A', volumeByLevelSql(source, ALL_FILTERS))], 150), true)
  )
    .setTitle('Log volume')
    .build();
  const lines =
    visualization === 'table'
      ? PanelBuilders.table()
          .setTitle('Logs')
          .setData(
            queryRunner([
              sqlQuery(
                'A',
                `SELECT timestamp AS "Time", level AS "level", body AS "Line", labels AS "Attributes" ` +
                  `FROM (${logLinesSql(source, ALL_FILTERS)}) ORDER BY "Time" DESC`,
                Format.Table
              ),
            ])
          )
          .build()
      : PanelBuilders.logs()
          .setTitle('Logs')
          .setData(queryRunner([sqlQuery('A', logLinesSql(source, ALL_FILTERS), Format.Logs)]))
          .setOption('showTime', true)
          .setOption('wrapLogMessage', true)
          .setOption('enableLogDetails', true)
          .setOption('enableInfiniteScrolling', false)
          .setOption('sortOrder', 'Descending' as never)
          .build();
  return new SceneFlexLayout({
    direction: 'column',
    children: [
      // Fixed heights: the page scrolls, so a flex item without one would collapse to nothing.
      new SceneFlexItem({ minHeight: 160, height: '20vh', body: volume }),
      new SceneFlexItem({ minHeight: 420, height: 'calc(100vh - 400px)', body: lines }),
    ],
  });
};

export interface BreakdownOptions {
  source: SignalSource;
  view: 'labels' | 'fields';
  /** The label or field to break down, or ALL for the overview of every key. */
  by: string;
  keys: DetectedKey[];
  primaryLabel: string;
  sort: SeriesSort;
  valueSearch: string;
  /** Whether a value is filtered in or out, for the Include / Exclude buttons. */
  valueFilterState: (key: string, value: string) => 'include' | 'exclude' | undefined;
  onSelectKey: (key: string) => void;
  onToggleValueFilter: (key: string, value: string, exclude: boolean) => void;
}

/** The Labels and Fields tabs: one panel per key, or one panel per value of one key. */
export const breakdownPanel = (options: BreakdownOptions): SceneObject => {
  const {
    source,
    view,
    by,
    keys,
    primaryLabel,
    sort,
    valueSearch,
    valueFilterState,
    onSelectKey,
    onToggleValueFilter,
  } = options;
  const shown = keys.filter((k) => !(view === 'labels' && k.key === primaryLabel));
  if (by === ALL) {
    // Overview: one stacked bar chart per key, the level first, then alphabetical.
    const ordered = [...shown].sort((a, b) =>
      a.key === 'level' ? -1 : b.key === 'level' ? 1 : a.key.localeCompare(b.key)
    );
    return new SceneCSSGridLayout({
      templateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
      autoRows: '200px',
      isLazy: true,
      children: ordered.map(({ key, cardinality }) =>
        stackedBars(
          namedSeries(
            panelQueryRunner([sqlQuery('A', volumeByValueSql(source, key, ALL_FILTERS, 20))], 80),
            key === 'level'
          ),
          'hidden'
        )
          .setTitle(keyDisplayName(key))
          .setDescription(`${cardinality} distinct value${cardinality === 1 ? '' : 's'}`)
          .setHeaderActions(
            <Button
              size="sm"
              variant="secondary"
              aria-label={`Select ${keyDisplayName(key)}`}
              tooltip={`View breakdown of values for ${keyDisplayName(key)}`}
              onClick={() => onSelectKey(key)}
            >
              Select
            </Button>
          )
          .build()
      ),
    });
  }
  // One key: a summary of all values, then one panel per value with Include / Exclude.
  const runner = queryRunner([sqlQuery('A', volumeByValueSql(source, by, ALL_FILTERS, 0))], 80);
  const summary = stackedBars(
    namedSeries(queryRunner([sqlQuery('A', volumeByValueSql(source, by, ALL_FILTERS, 20))], 150), by === 'level'),
    'right'
  )
    .setTitle(keyDisplayName(by))
    .build();
  const repeater = new SceneByFrameRepeater({
    $data: splitSeriesData(
      runner,
      () => sort,
      () => valueSearch
    ),
    body: new SceneCSSGridLayout({
      templateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
      autoRows: '200px',
      isLazy: true,
      children: [],
    }),
    getLayoutChild: (data, frame) => {
      const value = seriesName(frame);
      const state = valueFilterState(by, value);
      const panel: VizPanel = stackedBars(new SceneDataNode({ data: { ...data, series: [frame] } }), 'hidden')
        .setTitle(value)
        .setHeaderActions(
          <>
            <Button
              key="include"
              size="sm"
              variant={state === 'include' ? 'primary' : 'secondary'}
              fill={state === 'include' ? 'solid' : 'outline'}
              onClick={() => onToggleValueFilter(by, value, false)}
            >
              {state === 'include' ? 'Remove' : 'Include'}
            </Button>
            {by !== 'level' && (
              <Button
                key="exclude"
                size="sm"
                variant={state === 'exclude' ? 'primary' : 'secondary'}
                fill={state === 'exclude' ? 'solid' : 'outline'}
                onClick={() => onToggleValueFilter(by, value, true)}
              >
                {state === 'exclude' ? 'Remove' : 'Exclude'}
              </Button>
            )}
          </>
        )
        .build();
      if (by === 'level') {
        panel.onFieldConfigChange({
          ...panel.state.fieldConfig,
          defaults: {
            ...panel.state.fieldConfig.defaults,
            color: { mode: 'fixed' as never, fixedColor: levelColors[value] || levelColors.unknown },
          },
        });
      }
      return panel;
    },
  });
  return new SceneFlexLayout({
    direction: 'column',
    children: [
      new SceneFlexItem({ height: 220, body: summary }),
      new SceneFlexItem({ body: repeater, minHeight: 200 }),
    ],
  });
};
