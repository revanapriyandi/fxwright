// The pictures of this page. Each one fills the panel it is in.
import type { ReactElement } from 'react';

import type { DayResult } from '@/api/types';
import { CalendarHeatmap } from '@/components/CalendarHeatmap';
import { BarsChart } from '@/components/charts/BarsChart';
import { TimeChart } from '@/components/charts/TimeChart';
import { Scroll } from '@/components/desk/Scroll';
import { useStatus } from '@/components/status';
import { formatNumber, formatWeekdayShort } from '@/lib/format';
import { t } from '@/lib/i18n';
import { runningTotal } from '@/lib/runningTotal';

import { useResults } from './context';

const [FEWEST_WEEKS, MOST_WEEKS] = [13, 26];
const WEEK_MS = 7 * 86_400_000;

/** As many weeks as the results cover, within what fits. */
function weeksOf(days: DayResult[]): number {
  if (!days.length) return FEWEST_WEEKS;
  const span = Date.parse(days[days.length - 1].date) - Date.parse(days[0].date);
  return Math.min(Math.max(Math.ceil(span / WEEK_MS) + 1, FEWEST_WEEKS), MOST_WEEKS);
}

const useCurrency = (): string => useStatus().beat.currency ?? '';
const hourName = (hour: number): string => `${String(hour).padStart(2, '0')}.00`;
const edge = (value: number): string => `${formatNumber(value, 1)}R`;

export function CurveView(): ReactElement {
  const { trades } = useResults();
  const oldestFirst = trades.toSorted((a, b) => a.closed - b.closed);
  const totals = runningTotal(oldestFirst.map(({ pnl }) => pnl));
  const rows = oldestFirst.map(({ closed }, i) => ({ time: closed, total: totals[i] }));
  return (
    <TimeChart
      label={t('Running total')}
      zero
      rows={rows}
      format={(value) => formatNumber(value, 0)}
      series={[
        { key: 'total', name: t('Running total'), color: 'var(--series-1)', area: true },
      ]}
    />
  );
}

export function DaysView(): ReactElement {
  const { days } = useResults().report;
  const currency = useCurrency();
  return (
    <Scroll>
      <CalendarHeatmap days={days} currency={currency} weeks={weeksOf(days)} />
    </Scroll>
  );
}

export function SpreadView(): ReactElement {
  const { histogram } = useResults().report;
  return (
    <BarsChart
      label={t('How results spread')}
      valueName={t('Trades')}
      format={(value) => formatNumber(value, 0)}
      rows={histogram.map(({ from, to, trades }) => ({
        name: edge(from),
        title: t('{from} to {to}', { from: edge(from), to: edge(to) }),
        value: trades,
      }))}
    />
  );
}

export function HoursView(): ReactElement {
  const { hours } = useResults().report;
  return (
    <BarsChart
      label={t('Result by hour')}
      valueName={useCurrency()}
      signed
      rows={hours.map(({ slot, pnl }) => ({ name: hourName(slot), value: pnl }))}
    />
  );
}

export function WeekdaysView(): ReactElement {
  const { weekdays } = useResults().report;
  return (
    <BarsChart
      label={t('Result by weekday')}
      valueName={useCurrency()}
      signed
      rows={weekdays
        .slice(0, 5)
        .map(({ slot, pnl }) => ({ name: formatWeekdayShort(slot), value: pnl }))}
    />
  );
}
