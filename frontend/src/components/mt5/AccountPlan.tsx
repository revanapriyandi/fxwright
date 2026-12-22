import type { ReactElement } from 'react';

import type { Values } from '@/api/types';
import { Definitions } from '@/components/Definitions';
import type { Found } from '@/components/install/values';
import { Note } from '@/components/Note';
import { formatMoney, formatPercent } from '@/lib/format';
import { t } from '@/lib/i18n';

export const isUsable = ({ probe }: Found): boolean => probe.is_demo && probe.can_trade;

/** Why this account cannot be used right now, or null. */
export function AccountTrouble({ probe }: Found): ReactElement | null {
  if (!probe.is_demo) {
    return (
      <Note tone="warn">
        {t(
          'This is a real account. The setup takes you through the choices for real money.',
        )}
      </Note>
    );
  }
  if (!probe.can_trade) {
    return (
      <Note tone="warn">
        <b>{t('MetaTrader 5 does not let robots trade yet.')}</b>
        {t('Press the button Algo Trading at the top of MetaTrader 5, then check again.')}
      </Note>
    );
  }
  return null;
}

/** The account that was found, and the settings that follow from it. */
export function AccountPlan({ found, values }: { found: Found; values: Values }) {
  const { probe } = found;
  const risk = values.risk as Record<string, number>;
  const broker = values.broker as { server_offset_hours: number };
  const markets = values.markets.map((m) => `${m.symbol} ${m.timeframe}`).join(', ');
  return (
    <Definitions
      items={[
        [t('Account'), `${probe.server} ${probe.login}`],
        [t('Equity'), formatMoney(probe.equity, probe.currency)],
        [t('Markets'), markets || '–'],
        [t('Risk per trade'), formatPercent(risk.risk_per_trade_pct)],
        [t('Daily loss limit'), formatPercent(risk.max_daily_loss_pct)],
        [
          t('Clock of the broker'),
          t('New York plus {n} hours', { n: broker.server_offset_hours }),
        ],
      ]}
    />
  ) satisfies ReactElement;
}
