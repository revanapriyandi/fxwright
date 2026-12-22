import type { ReactElement } from 'react';

import { useAccount } from '@/api/desk';
import { Definitions } from '@/components/Definitions';
import { Scroll } from '@/components/desk/Scroll';
import { Loaded } from '@/components/Loaded';
import { formatMoney, formatNumber, formatPercent } from '@/lib/format';
import { t } from '@/lib/i18n';

/** The broker and the conditions of the account. */
export function CompanyPanel(): ReactElement {
  const query = useAccount();
  return (
    <Scroll>
      <Loaded query={query}>
        {({ account: a }) => {
          const money = (value: number): string => formatMoney(value, a.currency);
          return (
            <div className="grid gap-x-10 lg:grid-cols-2">
              <Definitions
                items={[
                  [t('Company'), a.company],
                  [t('Server'), a.server],
                  [
                    t('Kind of account'),
                    a.is_demo ? t('Demo, play money') : t('Real money'),
                  ],
                  [t('Leverage'), `1:${a.leverage}`],
                  [
                    t('Opposite positions'),
                    a.is_hedging ? t('allowed') : t('are netted'),
                  ],
                  [t('Robots may trade'), a.can_trade ? t('yes') : t('no')],
                  [t('Version of the terminal'), a.build],
                  [t('Ping to the broker'), `${formatNumber(a.ping_ms, 1)} ms`],
                ]}
              />
              <Definitions
                items={[
                  [t('Balance'), money(a.balance)],
                  [t('Equity'), money(a.equity)],
                  [t('Credit'), money(a.credit)],
                  [t('Margin in use'), money(a.margin)],
                  [t('Free margin'), money(a.margin_free)],
                  [t('Margin level'), a.margin ? formatPercent(a.margin_level, 0) : '–'],
                  [t('Warning of the broker below'), formatPercent(a.margin_call, 0)],
                  [
                    t('Broker closes positions below'),
                    formatPercent(a.margin_stop_out, 0),
                  ],
                ]}
              />
            </div>
          );
        }}
      </Loaded>
    </Scroll>
  );
}
