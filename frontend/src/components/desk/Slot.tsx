import type { ComponentType, ReactElement } from 'react';
import { type TabNode, useParentWorkspace } from 'react-resizable-panels';

import { PanelContext, type PanelData } from './panel';
import { Staged } from './Staged';

/** Gives a panel its own memory, which is saved together with the arrangement. */
export function Slot({
  tab,
  View,
}: {
  tab: TabNode<PanelData | null>;
  View: ComponentType;
}): ReactElement {
  const desk = useParentWorkspace<PanelData | null>();
  const setData = (data: PanelData, title?: string): void =>
    desk?.updateTab(tab.id, title ? { data, title } : { data });
  return (
    <PanelContext value={{ data: tab.data, setData }}>
      <Staged>
        <View />
      </Staged>
    </PanelContext>
  );
}
