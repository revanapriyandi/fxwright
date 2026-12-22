// The arrangement a user made is kept in the browser, one per desk.
import {
  normalizeWorkspaceModel,
  type TabsetNode,
  type WorkspaceModel,
} from 'react-resizable-panels';

import { type DeskNode, type DeskTab, kindOf } from './types';
import type { PanelData } from './panel';

type Model = WorkspaceModel<PanelData | null>;

const keyOf = (id: string): string => `fxwright-desk-${id}`;

/** Titles come from the code, and panels that no longer exist are dropped. */
function tidy(value: unknown, known: DeskTab[]): Model | null {
  return normalizeWorkspaceModel<PanelData | null>(value, {
    mapTab: (tab) => {
      const found = known.find(({ id }) => id === kindOf(tab.id));
      if (!found) return null;
      // A copy is named after its content, such as the market it shows.
      return { ...tab, title: (tab.id.includes('#') && tab.title) || found.title };
    },
  });
}

export function firstModel(layout: DeskNode, known: DeskTab[]): Model {
  const model = tidy({ version: 1, root: layout }, known);
  if (!model) throw new Error('The layout of this desk is invalid');
  return model;
}

export function loadModel(id: string, layout: DeskNode, known: DeskTab[]): Model {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(keyOf(id)) ?? 'null');
    return tidy(saved, known) ?? firstModel(layout, known);
  } catch {
    return firstModel(layout, known);
  }
}

export const saveModel = (id: string, model: Model): void =>
  localStorage.setItem(keyOf(id), JSON.stringify(model));

export function forgetModel(id: string): void {
  localStorage.removeItem(keyOf(id));
}

function tabsetsOf({ root, floating = [] }: Model): TabsetNode<PanelData | null>[] {
  const visit = (node: Model['root']): TabsetNode<PanelData | null>[] =>
    node.type === 'split' ? node.children.flatMap(visit) : [node];
  return [...visit(root), ...floating];
}

/** Ids of all panels that are somewhere on the desk. */
export const shownTabs = (model: Model): string[] =>
  tabsetsOf(model).flatMap(({ tabs }) => tabs.map(({ id }) => id));

/** The tabset that holds a panel right now. */
export function findTabset(
  model: Model | undefined,
  tabId: string,
): TabsetNode<PanelData | null> | null {
  const all = model ? tabsetsOf(model) : [];
  return all.find(({ tabs }) => tabs.some(({ id }) => id === tabId)) ?? null;
}
