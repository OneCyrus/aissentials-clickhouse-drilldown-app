import React from 'react';
import { PanelBuilders, SceneDataNode, SceneFlexItem, SceneFlexLayout, SceneObject } from '@grafana/scenes';
import { Button, IconButton } from '@grafana/ui';
import { namedSeries, stackedBars } from './panels';

export interface LandingTileOptions {
  /** The label value the tile is about, also its chart title. */
  value: string;
  favorite: boolean;
  /** The tile's slice of the page's volume and lines queries. */
  volume: SceneDataNode;
  lines: SceneDataNode;
  onToggleFavorite: () => void;
  onInclude: () => void;
  onShowLogs: () => void;
}

/** One value of the landing page: its volume, its latest lines, and the actions on it. */
export const landingTile = (options: LandingTileOptions): SceneObject => {
  const { value, favorite, volume, lines, onToggleFavorite, onInclude, onShowLogs } = options;
  const chart = stackedBars(namedSeries(volume, true), 'right')
    .setTitle(value)
    .setHeaderActions(
      <>
        <IconButton
          key="favorite"
          name={favorite ? 'favorite' : 'star'}
          tooltip={favorite ? 'Remove from favorites' : 'Add to favorites'}
          onClick={onToggleFavorite}
        />
        <Button
          key="include"
          size="sm"
          variant="secondary"
          fill="outline"
          tooltip={`Add ${value} to filters`}
          onClick={onInclude}
        >
          Include
        </Button>
        <Button key="show" size="sm" variant="primary" tooltip={`View logs for ${value}`} onClick={onShowLogs}>
          Show logs
        </Button>
      </>
    )
    .build();
  const logLines = PanelBuilders.logs()
    .setTitle('')
    .setHoverHeader(true)
    .setData(lines)
    .setOption('showTime', true)
    .setOption('enableLogDetails', false)
    .build();
  return new SceneFlexLayout({
    direction: 'row',
    height: 200,
    children: [
      new SceneFlexItem({ width: '40%', minWidth: 350, body: chart }),
      new SceneFlexItem({ minWidth: 300, body: logLines }),
    ],
  });
};
