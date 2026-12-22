import type { ReactElement, ReactNode } from 'react';

import { Definitions } from '@/components/Definitions';
import { Scroll } from '@/components/desk/Scroll';
import { Gain } from '@/components/Gain';
import { useStatus } from '@/components/status';
import { formatGain, formatNumber, formatPercent, formatR } from '@/lib/format';
import { t } from '@/lib/i18n';

import { useResults } from './context';

/** Every key figure of the chosen trades, one per line. */
export function SummaryView(): ReactElement {
  const { currency } = useStatus().beat;
  const { summary: s, previous } = useResults().report;
  const money = (value: number | null): string => formatGain(value, currency);
  const items: [string, ReactNode][] = [
    [t('Result'), <Gain key="pnl" value={s.pnl} text={money(s.pnl)} />],
    [t('Period before'), previous ? money(previous.pnl) : '–'],
    [t('Trades'), formatNumber(s.trades, 0)],
    [t('Won'), formatPercent((s.win_rate ?? NaN) * 100, 0)],
    [t('Profit factor'), formatNumber(s.profit_factor)],
    [t('Average trade'), formatR(s.expectancy_r)],
    [t('Deepest fall'), formatPercent(s.max_drawdown)],
    [t('Sharpe ratio'), formatNumber(s.sharpe)],
    [t('Average win'), money(s.average_win)],
    [t('Average loss'), money(s.average_loss && -s.average_loss)],
    [t('Best trade'), money(s.best)],
    [t('Worst trade'), money(s.worst)],
    [t('Wins in a row'), s.win_streak],
    [t('Losses in a row'), s.loss_streak],
    [t('Time in a trade'), t('{n} hours', { n: formatNumber(s.hold_hours, 1) })],
  ];
  return (
    <Scroll className="py-1">
      <Definitions items={items} />
    </Scroll>
  );
}
