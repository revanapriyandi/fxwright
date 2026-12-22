import { LayoutDashboard } from 'lucide-react';
import { type ReactElement, useMemo, useRef, useState } from 'react';
import {
  Separator,
  type TabNode,
  type TabRenderProps,
  type TabsetNode,
  useWorkspaceRef,
  Workspace,
} from 'react-resizable-panels';

import { RightClick } from '@/components/menu/RightClick';
import type { Menu } from '@/components/menu/types';
import { Button } from '@/components/ui/button';
import { t } from '@/lib/i18n';

import { announce } from './announce';
import { DragPreview } from './DragPreview';
import type { DeskProps } from './Desk';
import { LOOK, SEPARATOR_LOOK } from './look';
import { deskMenu } from './menu';
import { Toolbar } from './Toolbar';
import { useGlide } from './useGlide';
import { kindOf } from './types';
import { findTabset, firstModel, forgetModel, loadModel, saveModel } from './storage';
import type { PanelData } from './panel';
import { Slot } from './Slot';

/** Changes in which no panel takes another place. */
const STILL = ['select', 'resize', 'raise', 'update'];

const drawSeparator = (): ReactElement => <Separator className={SEPARATOR_LOOK} />;

/** Panels as tabs that can be dragged to any side, resized, floated, enlarged and hidden. */
export function Docked({ id, tabs: known, layout }: DeskProps): ReactElement {
  const desk = useWorkspaceRef<PanelData | null>();
  const root = useRef<HTMLDivElement>(null);
  const glide = useGlide(root);
  const [initial] = useState(() => loadModel(id, layout, known));

  const reset = (): void => {
    glide.remember();
    forgetModel(id);
    desk.current?.setModel(firstModel(layout, known));
  };

  const menuOf = (
    tabset: TabsetNode<PanelData | null>,
    tabId = tabset.selectedId,
  ): Menu => {
    const isAlone = tabset.tabs.length < 2;
    const place = { known, tabsetId: tabset.id, tabId, isAlone, reset };
    return desk.current ? deskMenu({ ...place, desk: desk.current, glide }) : [];
  };

  const drawContent = useMemo(() => {
    const views = new Map(known.map(({ id: kind, View }) => [kind, View]));
    return (tab: TabNode<PanelData | null>): ReactElement | null => {
      const View = views.get(kindOf(tab.id));
      return View ? <Slot tab={tab} View={View} /> : null;
    };
  }, [known]);

  const drawTab = (
    tab: TabNode<PanelData | null>,
    props: TabRenderProps,
  ): ReactElement => (
    <RightClick
      menu={() => {
        const tabset = findTabset(desk.current?.getModel(), tab.id);
        return tabset ? menuOf(tabset, tab.id) : [];
      }}
    >
      <div {...props}>{tab.title}</div>
    </RightClick>
  );

  const drawToolbar = (tabset: TabsetNode<PanelData | null>): ReactElement => (
    <Toolbar name={tabset.tabs[0]?.title ?? ''} menu={() => menuOf(tabset)} />
  );

  return (
    <Workspace<PanelData | null>
      workspaceRef={desk}
      elementRef={root}
      defaultModel={initial}
      classNames={LOOK}
      className="min-h-0 flex-1"
      lazyTabContent
      tabsetMinWidth="16rem"
      tabsetMinHeight="9rem"
      renderTab={drawTab}
      renderTabContent={drawContent}
      renderTabsetToolbar={drawToolbar}
      renderSeparator={drawSeparator}
      renderEmptyTabset={() => (
        <Button variant="outline" className="m-4" onClick={reset}>
          <LayoutDashboard /> {t('Reset the arrangement')}
        </Button>
      )}
      getKeyboardMoveAnnouncement={announce}
      renderDragPreview={(tab) => <DragPreview title={tab.title ?? tab.id} />}
      renderTabsetDragPreview={({ tabs }) => (
        <DragPreview title={tabs.map(({ title }) => title).join(', ')} />
      )}
      onBeforeModelChange={glide.remember}
      onModelChanged={(model, { reason }) => {
        saveModel(id, model);
        if (!STILL.includes(reason)) glide.play();
      }}
    />
  );
}
