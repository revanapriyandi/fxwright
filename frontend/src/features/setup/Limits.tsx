import { ShieldAlert } from 'lucide-react';
import type { ReactElement } from 'react';

import { PERMISSIONS } from '@/components/agent/permissions';
import { formatMoney, formatPercent } from '@/lib/format';
import { t } from '@/lib/i18n';

import { Block } from './Block';
import type { Setup } from './types';

/** The figures that matter more than any strategy. */
export function Limits({ setup }: { setup: Setup }): ReactElement {
  const { draft, equity, currency, practice, isReal } = setup;
  const risk = draft.values.risk as Record<string, number>;
  const may = PERMISSIONS.find(({ id }) => id === draft.get('agent.permission'));
  const rows: [name: string, pct: number][] = [
    [t('per trade'), risk.risk_per_trade_pct],
    [t('per day'), risk.max_daily_loss_pct],
    [t('in total, then it stops'), risk.max_drawdown_pct],
  ];
  const kind = isReal ? t('Real money') : practice ? t('Practice money') : t('Demo');
  return (
    <Block Icon={ShieldAlert} title={t('The most it can lose')}>
      <dl className="divide-y text-sm">
        {rows.map(([name, pct]) => (
          <div key={name} className="flex items-baseline justify-between gap-3 py-2">
            <dt className="text-muted-foreground">{name}</dt>
            <dd className="font-semibold">
              {formatMoney((equity * pct) / 100, currency)}{' '}
              <small className="font-normal text-muted-foreground">
                {formatPercent(pct)}
              </small>
            </dd>
          </div>
        ))}
        <div className="flex items-baseline justify-between gap-3 py-2">
          <dt className="text-muted-foreground">{t('Account')}</dt>
          <dd className="font-medium">
            {kind}, {formatMoney(equity, currency)}
          </dd>
        </div>
        <div className="flex items-baseline justify-between gap-3 py-2">
          <dt className="text-muted-foreground">{t('The AI')}</dt>
          <dd className="font-medium">{may?.name}</dd>
        </div>
      </dl>
    </Block>
  );
}
