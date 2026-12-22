import type { ReactElement } from 'react';

import { Desk } from '@/components/desk/Desk';
import { type DeskNode, type DeskTab, row, tabs } from '@/components/desk/types';
import { Page } from '@/components/Page';
import { t } from '@/lib/i18n';

import { DecisionLog } from './DecisionLog';
import { LogView } from './LogView';
import { Pictures } from './Pictures';

const PANELS: DeskTab[] = [
  { id: 'decisions', title: t('Decisions'), View: DecisionLog, height: 'h-[32rem]' },
  { id: 'pictures', title: t('Pictures'), View: Pictures, height: 'h-[32rem]' },
  { id: 'log', title: t('Log'), View: LogView, height: 'h-[32rem]' },
];

const LAYOUT: DeskNode = row([
  tabs(['decisions'], { size: 60 }),
  tabs(['pictures', 'log']),
]);

/** Why the bot did or did not trade, the pictures it saved, and its technical log. */
export default function ActivityPage(): ReactElement {
  return (
    <Page title={t('Activity')} fill>
      <Desk id="activity" tabs={PANELS} layout={LAYOUT} />
    </Page>
  );
}
