import { type ReactElement, useMemo } from 'react';

import type { Backtest } from '@/api/types';
import { TimeChart } from '@/components/charts/TimeChart';
import { Gain } from '@/components/Gain';
import { Note } from '@/components/Note';
import { Stat } from '@/components/Stat';
import {
  formatChange,
  formatDate,
  formatGain,
  formatMonth,
  formatNumber,
  formatPercent,
} from '@/lib/format';
import { t, tx } from '@/lib/i18n';

const MOST_POINTS = 700;

/** Fewer points than pixels are enough. The newest one always stays. */
function thin<T>(points: T[]): T[] {
  const step = Math.ceil(points.length / MOST_POINTS);
  return points.filter((_, i) => (points.length - 1 - i) % step === 0);
}

interface Props {
  report: Backtest;
  currency: string;
}

export function ReplayReport({ report, currency }: Props): ReactElement {
  const { start_balance, end_equity, trades, win_rate, profit_factor, curve } = report;
  const change = end_equity - start_balance;
  const rows = useMemo(
    () => thin(curve).map(([time, equity]) => ({ time, equity })),
    [curve],
  );
  return (
    <div className="grid gap-6">
      <div className="grid grid-cols-2 gap-6 sm:grid-cols-3 lg:grid-cols-5">
        <Stat
          name={t('Result')}
          value={<Gain value={change} text={formatGain(change, currency)} />}
          note={formatChange((change / start_balance) * 100)}
        />
        <Stat name={t('Trades')} value={formatNumber(trades, 0)} />
        <Stat name={t('Won')} value={formatPercent(win_rate * 100, 0)} />
        <Stat name={t('Profit factor')} value={formatNumber(profit_factor)} />
        <Stat name={t('Deepest fall')} value={formatPercent(report.max_drawdown * 100)} />
      </div>
      {report.halted && (
        <Note tone="warn">
          {t('The rules stopped trading on the way: {reason}.', {
            reason: tx(report.halted),
          })}
        </Note>
      )}
      <TimeChart
        label={t('Equity during the replay')}
        className="h-72"
        rows={rows}
        format={(value) => formatNumber(value, 0)}
        formatTime={formatMonth}
        formatTitle={formatDate}
        series={[
          { key: 'equity', name: t('Equity'), color: 'var(--series-1)', area: true },
        ]}
      />
    </div>
  );
}
