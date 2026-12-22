import type { ReactElement } from 'react';

import { Desk } from '@/components/desk/Desk';
import { column, type DeskNode, row, tabs } from '@/components/desk/types';
import { Page } from '@/components/Page';
import { SHARED_PANELS } from '@/components/panels/shared';
import { t } from '@/lib/i18n';

import { StatusStrip } from './StatusStrip';
import { Trouble } from './Trouble';

const LAYOUT: DeskNode = row([
  column(
    [
      tabs(['curve', 'chart']),
      row(
        [
          tabs(['positions', 'history', 'decisions'], { size: 60 }),
          tabs(['calendar', 'news', 'days']),
        ],
        40,
      ),
    ],
    76,
  ),
  column(
    [tabs(['signals', 'experience']), tabs(['limits', 'exposure'], { size: 42 })],
    24,
  ),
]);

/** The state of the bot in one line, and below it panels to arrange as you like. */
export default function OverviewPage(): ReactElement {
  return (
    <Page title={t('Overview')} quiet fill>
      <Trouble />
      <StatusStrip />
      <Desk id="overview-3" tabs={SHARED_PANELS} layout={LAYOUT} />
    </Page>
  );
}
