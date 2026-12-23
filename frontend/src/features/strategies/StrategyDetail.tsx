import { Check, X } from 'lucide-react';
import type { ReactElement } from 'react';

import type { Model } from '@/api/types';
import { TimeChart } from '@/components/charts/TimeChart';
import {
  formatDate,
  formatMonth,
  formatNumber,
  formatPercent,
  formatR,
} from '@/lib/format';
import { t } from '@/lib/i18n';
import { strategyColor } from '@/lib/names';
import { cn } from '@/lib/utils';

import { DEMANDS } from './demandTexts';

/** Luck beside skill: the same moments, with the direction left to a coin. */
function BesideACoin({ stats }: Pick<Model, 'stats'>): ReactElement | null {
  const { mean_r, random_mean_r: coin, random_as_good: asGood } = stats;
  if (coin === undefined || asGood === undefined) return null;
  return (
    <p className="text-xs leading-relaxed text-muted-foreground">
      {t(
        'It made {own} per trade. A random direction at the same moments made {coin}, and was at least as good in {pct} of the tries.',
        { own: formatR(mean_r), coin: formatR(coin), pct: formatPercent(asGood * 100) },
      )}
    </p>
  );
}

/** A strategy on prices it had never seen, and how it did against each demand. */
export function StrategyDetail({ model }: { model: Model }): ReactElement {
  return (
    <div className="grid gap-4">
      <TimeChart
        label={t('Result on unseen data')}
        className="h-56"
        zero
        rows={model.curve.map(([time, total]) => ({ time, total }))}
        format={(value) => `${formatNumber(value, 0)}R`}
        formatTime={formatMonth}
        formatTitle={formatDate}
        series={[
          {
            key: 'total',
            name: t('Result'),
            color: strategyColor(model.strategy, 0),
            area: true,
          },
        ]}
      />
      <BesideACoin stats={model.stats} />
      <ul className="grid gap-2 text-sm">
        {model.gate.map(({ id, value, need, ok }) => {
          const demand = DEMANDS[id];
          const Mark = ok ? Check : X;
          return (
            <li key={id} className="flex gap-3 rounded-lg bg-muted/50 p-3">
              <Mark
                aria-label={ok ? t('met') : t('not met')}
                className={cn('size-5 shrink-0', ok ? 'text-up' : 'text-down')}
              />
              <span className="grid flex-1 gap-0.5">
                <b className="font-medium">{demand.name}</b>
                <span className="text-xs text-muted-foreground">
                  {demand.why} {t('Demand: {need}.', { need: demand.need(need) })}
                </span>
              </span>
              <b className="font-semibold">{demand.show(value)}</b>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
