import { EllipsisVertical } from 'lucide-react';
import type { ReactElement } from 'react';

import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

import { MenuEntries, type MenuParts } from './MenuEntries';
import type { Menu } from './types';

const PARTS: MenuParts = {
  Item: DropdownMenuItem,
  CheckboxItem: DropdownMenuCheckboxItem,
  Separator: DropdownMenuSeparator,
};

interface Props {
  label: string;
  menu: () => Menu;
}

/** The same menu as a right click, for everybody who does not think of trying one. */
export const MoreButton = ({ label, menu }: Props): ReactElement => (
  <DropdownMenu>
    <DropdownMenuTrigger asChild>
      <Button variant="ghost" size="icon-xs" aria-label={label}>
        <EllipsisVertical />
      </Button>
    </DropdownMenuTrigger>
    <DropdownMenuContent align="end" className="min-w-52">
      <MenuEntries menu={menu()} parts={PARTS} />
    </DropdownMenuContent>
  </DropdownMenu>
);
