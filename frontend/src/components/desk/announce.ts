// What a screen reader says while a panel is moved with the keyboard.
import type { KeyboardMoveAnnouncementArgs } from 'react-resizable-panels';

import { t } from '@/lib/i18n';
import type { PanelData } from './panel';

const PLACES: Record<string, string> = {
  left: t('left of'),
  right: t('right of'),
  top: t('above'),
  bottom: t('below'),
  center: t('together with'),
};

export function announce(args: KeyboardMoveAnnouncementArgs<PanelData | null>): string {
  const { type, tab, target, targetIndex, targetCount, targetTabset } = args;
  const name = tab.title ?? tab.id;
  if (type === 'cancel') return t('{name} stays where it was.', { name });
  if (type === 'drop') return t('{name} has moved.', { name });
  if (type === 'start' || !target) {
    return t(
      'Moving {name}. Arrow keys choose a place, Enter confirms, Escape cancels.',
      {
        name,
      },
    );
  }
  const side =
    'region' in target ? target.region : 'edge' in target ? target.edge : 'center';
  return t('{place} {other}, place {n} of {all}', {
    place: PLACES[side],
    other: targetTabset?.tabs[0]?.title ?? t('all panels'),
    n: targetIndex + 1,
    all: targetCount,
  });
}
