import type { ReactElement } from 'react';

import { Desk } from '@/components/desk/Desk';
import { column, type DeskNode, type DeskTab, row, tabs } from '@/components/desk/types';
import { Page } from '@/components/Page';
import { t } from '@/lib/i18n';

import { AddPrices } from './AddPrices';
import { Check } from './Check';
import { Replay } from './Replay';
import { TestOrder } from './TestOrder';

const PANELS: DeskTab[] = [
  { id: 'replay', title: t('Replay'), View: Replay },
  { id: 'check', title: t('Check'), View: Check },
  { id: 'order', title: t('Test order'), View: TestOrder },
  { id: 'prices', title: t('Add prices'), View: AddPrices },
];

const LAYOUT: DeskNode = row([
  tabs(['replay'], { size: 64 }),
  column([tabs(['check', 'order']), tabs(['prices'])]),
]);

/** Things to do by hand: replay history, test the account, add older prices. */
export default function ToolsPage(): ReactElement {
  return (
    <Page title={t('Tools')} quiet fill>
      <Desk id="tools" tabs={PANELS} layout={LAYOUT} />
    </Page>
  );
}
