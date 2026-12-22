import {
  Columns2,
  CopyPlus,
  EyeOff,
  Maximize2,
  Minimize2,
  PanelBottom,
  PictureInPicture2,
  Plus,
  RotateCcw,
  Rows2,
} from 'lucide-react';
import type { WorkspaceImperativeHandle } from 'react-resizable-panels';

import type { Menu } from '@/components/menu/types';
import { t } from '@/lib/i18n';

import { shownTabs } from './storage';
import type { DeskTab } from './types';
import type { Glide } from './useGlide';
import type { PanelData } from './panel';

export type Handle = WorkspaceImperativeHandle<PanelData | null>;

interface Place {
  desk: Handle;
  glide: Glide;
  /** Every panel this desk knows, shown or hidden. */
  known: DeskTab[];
  tabsetId: string;
  tabId: string | undefined;
  isAlone: boolean;
  reset: () => void;
}

function sizeEntries({ desk, tabsetId }: Place): Menu {
  const { maximizedTabsetId, floating } = desk.getModel();
  if (floating?.some(({ id }) => id === tabsetId)) {
    const dock = (): void => desk.moveTabset(tabsetId, { edge: 'right' });
    return [{ text: t('Put back into the desk'), Icon: PanelBottom, run: dock }];
  }
  return [
    maximizedTabsetId === tabsetId
      ? { text: t('Restore the size'), Icon: Minimize2, run: () => desk.restoreTabset() }
      : {
          text: t('Fill the desk'),
          Icon: Maximize2,
          run: () => desk.maximizeTabset(tabsetId),
        },
  ];
}

function tabEntries({ desk, tabsetId, tabId, isAlone }: Place): Menu {
  if (!tabId) return [];
  return [
    {
      text: t('Let it float'),
      Icon: PictureInPicture2,
      run: () => desk.floatTab(tabId, { width: 460, height: 340 }),
    },
    {
      text: t('Split to the right'),
      Icon: Columns2,
      disabled: isAlone,
      run: () => desk.moveTab(tabId, { tabsetId, region: 'right' }),
    },
    {
      text: t('Split below'),
      Icon: Rows2,
      disabled: isAlone,
      run: () => desk.moveTab(tabId, { tabsetId, region: 'bottom' }),
    },
    { text: t('Hide'), Icon: EyeOff, run: () => desk.closeTab(tabId) },
  ];
}

/** What can be done with a panel, for its button and for a right click on its tab. */
export function deskMenu(place: Place): Menu {
  const { desk, glide, known, tabsetId, reset } = place;
  const shown = shownTabs(desk.getModel());
  const hidden = known.filter(({ id }) => !shown.includes(id));
  const menu: Menu = [
    ...sizeEntries(place),
    ...tabEntries(place),
    'line',
    ...known
      .filter(({ many }) => many)
      .map(({ id, title }) => ({
        text: t('Add another: {name}', { name: title }),
        Icon: CopyPlus,
        run: () => {
          const tab = { id: `${id}#${Date.now()}`, title, data: null };
          desk.addTab(tab, { tabsetId });
        },
      })),
    ...hidden.map(({ id, title }) => ({
      text: t('Show {name}', { name: title }),
      Icon: Plus,
      run: () => void desk.addTab({ id, title, data: null }, { tabsetId }),
    })),
    { text: t('Reset the arrangement'), Icon: RotateCcw, run: reset },
  ];
  return menu.map((entry) =>
    entry === 'line'
      ? entry
      : {
          ...entry,
          run: () => {
            glide.remember();
            entry.run();
          },
        },
  );
}
