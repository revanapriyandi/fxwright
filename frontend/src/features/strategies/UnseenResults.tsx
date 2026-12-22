import { type ReactElement, useMemo } from 'react';

import type { Model } from '@/api/types';
import { type Row, TimeChart } from '@/components/charts/TimeChart';
import { formatDate, formatMonth, formatNumber } from '@/lib/format';
import { t } from '@/lib/i18n';
import { strategyColor, strategyLabel } from '@/lib/names';

import { useMarketModels } from './context';

/** One row per moment at which any strategy closed a test trade. */
function toRows(models: Model[]): Row[] {
  const rows = new Map<number, Row>();
  for (const { strategy, curve } of models) {
    for (const [time, total] of curve) {
      const row = rows.get(time) ?? { time };
      row[strategy] = total;
      rows.set(time, row);
    }
  }
  return [...rows.values()].toSorted((a, b) => a.time - b.time);
}

/** Adds up every test trade after costs. 1R is the amount one trade risks. */
export function UnseenResults(): ReactElement {
  const models = useMarketModels();
  const rows = useMemo(() => toRows(models), [models]);
  return (
    <TimeChart
      label={t('Result on unseen data')}
      zero
      rows={rows}
      format={(value) => `${formatNumber(value, 0)}R`}
      formatTime={formatMonth}
      formatTitle={formatDate}
      series={models.map(({ strategy }, i) => ({
        key: strategy,
        name: strategyLabel(strategy).name,
        color: strategyColor(strategy, i),
      }))}
    />
  );
}
