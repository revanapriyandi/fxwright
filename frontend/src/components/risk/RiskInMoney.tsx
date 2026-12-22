import type { ReactElement } from 'react';

import { Stat } from '@/components/Stat';
import { formatMoney } from '@/lib/format';
import { t } from '@/lib/i18n';

interface Props {
  risk: Record<string, number>;
  equity: number;
  currency: string;
}

/** What the percentages mean in money. */
export function RiskInMoney({ risk, equity, currency }: Props): ReactElement {
  const money = (pct: number): string => formatMoney((equity * pct) / 100, currency);
  return (
    <div className="grid gap-4 sm:grid-cols-3">
      <Stat name={t('Per trade')} value={money(risk.risk_per_trade_pct)} />
      <Stat name={t('Per day')} value={money(risk.max_daily_loss_pct)} />
      <Stat name={t('In total')} value={money(risk.max_drawdown_pct)} />
    </div>
  );
}
