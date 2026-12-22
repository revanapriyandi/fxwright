import { type MouseEvent, type ReactElement, useState } from 'react';

import {
  ContextMenu,
  ContextMenuCheckboxItem,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from '@/components/ui/context-menu';

import { MenuEntries, type MenuParts } from './MenuEntries';
import type { Menu } from './types';

const PARTS: MenuParts = {
  Item: ContextMenuItem,
  CheckboxItem: ContextMenuCheckboxItem,
  Separator: ContextMenuSeparator,
};

interface Props {
  /** Built when the menu opens, because it can depend on what was clicked. */
  menu: (event: MouseEvent) => Menu;
  children: ReactElement;
}

/** Adds a menu to its child for a right click, a long press or the menu key. */
export function RightClick({ menu, children }: Props): ReactElement {
  const [entries, setEntries] = useState<Menu>([]);
  return (
    <ContextMenu>
      <ContextMenuTrigger
        asChild
        onContextMenuCapture={(event) => setEntries(menu(event))}
      >
        {children}
      </ContextMenuTrigger>
      {entries.length > 0 && (
        <ContextMenuContent className="min-w-52">
          <MenuEntries menu={entries} parts={PARTS} />
        </ContextMenuContent>
      )}
    </ContextMenu>
  );
}
