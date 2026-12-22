import type { ComponentType } from 'react';
import type { TabsetNodeInput, WorkspaceNodeInput } from 'react-resizable-panels';

import type { PanelData } from './panel';

/** One panel of a desk. The user decides where it sits. */
export interface DeskTab {
  id: string;
  title: string;
  View: ComponentType;
  /** Height on a phone, as a class. Without it the content decides. */
  height?: string;
  /** Can be added as often as wanted, each with its own content. */
  many?: boolean;
}

/** The id of the kind of panel. Copies carry a number behind a hash. */
export const kindOf = (id: string): string => id.split('#')[0];

export type DeskNode = WorkspaceNodeInput<PanelData | null>;

type Options = Pick<
  TabsetNodeInput<PanelData | null>,
  'size' | 'collapsible' | 'minWidth' | 'minHeight'
>;

/** Panels that share one place, as tabs. */
export const tabs = (ids: string[], options: Options = {}): DeskNode => ({
  type: 'tabset',
  tabs: ids.map((id) => ({ id, data: null })),
  ...options,
});

export const row = (children: DeskNode[], size?: number): DeskNode => ({
  type: 'split',
  orientation: 'horizontal',
  children,
  size,
});

export const column = (children: DeskNode[], size?: number): DeskNode => ({
  type: 'split',
  orientation: 'vertical',
  children,
  size,
});
