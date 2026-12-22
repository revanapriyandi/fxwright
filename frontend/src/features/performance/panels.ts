import { column, type DeskNode, type DeskTab, row, tabs } from '@/components/desk/types';
import { t } from '@/lib/i18n';

import { CurveView, DaysView, HoursView, SpreadView, WeekdaysView } from './charts';
import { MarketsView, StrategiesView } from './ComparisonTable';
import { SummaryView } from './SummaryView';
import { TradesView } from './TradesView';

export const PANELS: DeskTab[] = [
  { id: 'summary', title: t('Key figures'), View: SummaryView },
  { id: 'curve', title: t('Running total'), View: CurveView, height: 'h-72' },
  { id: 'days', title: t('Trading days'), View: DaysView },
  { id: 'hours', title: t('Result by hour'), View: HoursView, height: 'h-64' },
  { id: 'weekdays', title: t('Result by weekday'), View: WeekdaysView, height: 'h-64' },
  { id: 'spread', title: t('How results spread'), View: SpreadView, height: 'h-64' },
  { id: 'trades', title: t('Closed trades'), View: TradesView, height: 'h-96' },
  { id: 'strategies', title: t('By strategy'), View: StrategiesView },
  { id: 'markets', title: t('By market'), View: MarketsView },
];

export const LAYOUT: DeskNode = row([
  tabs(['summary'], { size: 19 }),
  column(
    [
      row([tabs(['curve'], { size: 62 }), tabs(['days', 'spread'])], 48),
      row([
        tabs(['trades', 'strategies', 'markets'], { size: 62 }),
        tabs(['hours', 'weekdays']),
      ]),
    ],
    81,
  ),
]);
