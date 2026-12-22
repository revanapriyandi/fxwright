import { type ComponentType, type ReactElement, useState } from 'react';

import { Panel } from '@/components/Panel';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { cn } from '@/lib/utils';

import type { DeskProps } from './Desk';
import { PanelContext, type PanelData } from './panel';
import { Staged } from './Staged';
import type { DeskNode, DeskTab } from './types';

function groupsOf(node: DeskNode): string[][] {
  return node.type === 'split'
    ? node.children.flatMap(groupsOf)
    : [node.tabs.map(({ id }) => id)];
}

/** On a phone a panel remembers its content only while the page is open. */
function Slot({ View }: { View: ComponentType }): ReactElement {
  const [data, setData] = useState<PanelData | null>(null);
  return (
    <PanelContext value={{ data, setData }}>
      <Staged>
        <View />
      </Staged>
    </PanelContext>
  );
}

function Group({ items }: { items: DeskTab[] }): ReactElement {
  const [{ title, View, height }] = items;
  if (items.length === 1) {
    return (
      <Panel title={title} flush>
        <div className={height}>
          <Slot View={View} />
        </div>
      </Panel>
    );
  }
  return (
    <Panel flush>
      <Tabs defaultValue={items[0].id}>
        <div className="overflow-x-auto overflow-y-hidden border-b px-1 [scrollbar-width:none]">
          <TabsList variant="line">
            {items.map((item) => (
              <TabsTrigger key={item.id} value={item.id}>
                {item.title}
              </TabsTrigger>
            ))}
          </TabsList>
        </div>
        {items.map((item) => (
          <TabsContent key={item.id} value={item.id} className={cn(item.height)}>
            <Slot View={item.View} />
          </TabsContent>
        ))}
      </Tabs>
    </Panel>
  );
}

/** The groups of the desk in reading order. */
export const Stacked = ({ tabs, layout }: DeskProps): ReactElement => (
  <div className="grid gap-3">
    {groupsOf(layout).map((ids) => (
      <Group key={ids[0]} items={tabs.filter(({ id }) => ids.includes(id))} />
    ))}
  </div>
);
