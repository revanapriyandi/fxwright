import type { ReactElement } from 'react';

import type { OrderCheck } from '@/api/types';
import { formatMoney, formatPercent } from '@/lib/format';
import { t } from '@/lib/i18n';
import { cn } from '@/lib/utils';

/** What an order can lose and win, against the owner's limit. */
export function RiskLine({ check }: { check: OrderCheck }): ReactElement {
  const { risk_money, risk_pct, reward_money, cap_pct, above_cap, currency } = check;
  const share = Math.min(risk_pct / cap_pct, 1);
  return (
    <div className="grid gap-2 rounded-lg bg-muted/50 p-3 text-xs">
      <div className="flex justify-between gap-3">
        <span>
          {t('Can lose')}{' '}
          <b className="text-down">
            {formatMoney(risk_money, currency)} ({formatPercent(risk_pct, 2)})
          </b>
        </span>
        {reward_money !== null && (
          <span>
            {t('can win')}{' '}
            <b className="text-up">{formatMoney(reward_money, currency)}</b>
          </span>
        )}
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-muted">
        <div
          className={cn('h-full rounded-full', above_cap ? 'bg-down' : 'bg-primary')}
          style={{ width: `${share * 100}%` }}
        />
      </div>
      <span className={cn('text-muted-foreground', above_cap && 'text-down')}>
        {t('Your limit per trade is {n}', { n: formatPercent(cap_pct, 1) })}
      </span>
    </div>
  );
}
