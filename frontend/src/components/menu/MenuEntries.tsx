import type { ComponentType, ReactElement, ReactNode } from 'react';

import type { Menu } from './types';

interface ItemProps {
  disabled?: boolean;
  onSelect?: () => void;
  children?: ReactNode;
}

/** The pieces of a dropdown or of a context menu. Both look the same. */
export interface MenuParts {
  Item: ComponentType<ItemProps>;
  CheckboxItem: ComponentType<ItemProps & { checked?: boolean }>;
  Separator: ComponentType;
}

export const MenuEntries = ({
  menu,
  parts: { Item, CheckboxItem, Separator },
}: {
  menu: Menu;
  parts: MenuParts;
}): ReactElement => (
  <>
    {menu.map((entry, i) => {
      if (entry === 'line') return <Separator key={`line-${i}`} />;
      const { text, Icon, run, checked, disabled } = entry;
      if (checked !== undefined) {
        return (
          <CheckboxItem key={text} checked={checked} disabled={disabled} onSelect={run}>
            {text}
          </CheckboxItem>
        );
      }
      return (
        <Item key={text} disabled={disabled} onSelect={run}>
          {Icon && <Icon aria-hidden />}
          {text}
        </Item>
      );
    })}
  </>
);
