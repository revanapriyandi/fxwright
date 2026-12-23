import type { ReactElement } from 'react';

import { AiLimits } from '@/components/ai/AiLimits';
import { Desk } from '@/components/desk/Desk';
import { column, type DeskNode, type DeskTab, row, tabs } from '@/components/desk/types';
import { Page } from '@/components/Page';
import { SizePanel } from '@/components/panels/SizePanel';
import { t } from '@/lib/i18n';

import { AddPrices } from './AddPrices';
import { Check } from './Check';
import { Costs } from './Costs';
import { Export } from './Export';
import { Hours } from './Hours';
import { Ideas } from './Ideas';
import { Replay } from './Replay';
import { RiskOutlook } from './RiskOutlook';
import { Strength } from './Strength';
import { TestOrder } from './TestOrder';
import { WhatIf } from './WhatIf';

const PANELS: DeskTab[] = [
  { id: 'ideas', title: t('Ideas'), View: Ideas },
  { id: 'risk', title: t('What luck can do'), View: RiskOutlook },
  { id: 'what-if', title: t('Other rules'), View: WhatIf },
  { id: 'replay', title: t('Replay'), View: Replay },
  { id: 'costs', title: t('Costs'), View: Costs, height: 'h-96' },
  { id: 'hours', title: t('Hours'), View: Hours },
  { id: 'strength', title: t('Currencies'), View: Strength },
  { id: 'limits', title: t('AI limits'), View: AiLimits },
  { id: 'size', title: t('Position size'), View: SizePanel },
  { id: 'check', title: t('Check'), View: Check },
  { id: 'order', title: t('Test order'), View: TestOrder },
  { id: 'export', title: t('Export'), View: Export },
  { id: 'prices', title: t('Add prices'), View: AddPrices },
];

/** On the left what to trade and where, on the right who decides and what to do by hand. */
const LAYOUT: DeskNode = row([
  column(
    [
      tabs(['ideas', 'risk', 'what-if', 'replay'], { size: 52 }),
      tabs(['costs', 'hours', 'strength'], { size: 48 }),
    ],
    58,
  ),
  column(
    [
      tabs(['limits'], { size: 46 }),
      tabs(['size', 'check', 'order', 'export', 'prices'], { size: 54 }),
    ],
    42,
  ),
]);

/** Ideas and costs before a trade, the limits of the AIs, and everything done by hand. */
export default function ToolsPage(): ReactElement {
  return (
    <Page title={t('Tools')} quiet fill>
      {/* A new name, because an arrangement saved earlier does not know the new panels. */}
      <Desk id="workbench" tabs={PANELS} layout={LAYOUT} />
    </Page>
  );
}
