import type { ReactElement } from 'react';

import { useFunds, useWatch } from '@/api/live';
import { usePositions } from '@/components/account/usePositions';
import { useToday } from '@/components/account/useToday';
import { AnimatedNumber } from '@/components/AnimatedNumber';
import { Gain } from '@/components/Gain';
import { useStatus } from '@/components/status';
import { formatGain, formatMoney } from '@/lib/format';
import { t } from '@/lib/i18n';
import { later } from '@/lib/later';

import { AccountFigure } from './AccountFigure';

const BalanceCard = later(() => import('@/features/account/BalanceCard'), 'BalanceCard');
const EquityCard = later(() => import('@/features/account/EquityCard'), 'EquityCard');
const TodayCard = later(() => import('@/features/account/TradeCards'), 'TodayCard');
const OpenCard = later(() => import('@/features/account/TradeCards'), 'OpenCard');

/** The money, in sight on every page. Each figure opens to show where it comes from. */
export function AccountBar(): ReactElement {
  const { beat, markets } = useStatus();
  useWatch(markets.map(({ symbol }) => symbol));
  const funds = useFunds();
  const { currency = '' } = beat;
  const equity = funds?.equity ?? beat.equity;
  const balance = funds?.balance ?? beat.balance;
  const today = useToday().pnl;
  const open = usePositions().reduce((sum, { profit }) => sum + profit, 0);
  return (
    <div
      role="group"
      aria-label={t('Account')}
      className="flex min-w-0 items-center gap-2 overflow-hidden p-0.5"
    >
      <AccountFigure
        name={t('Equity')}
        value={
          equity === undefined ? (
            '–'
          ) : (
            <AnimatedNumber value={equity} format={(v) => formatMoney(v, currency)} />
          )
        }
      >
        {(onClose) => (
          <EquityCard equity={equity ?? 0} balance={balance ?? 0} onClose={onClose} />
        )}
      </AccountFigure>
      <AccountFigure
        name={t('Balance')}
        value={formatMoney(balance, currency)}
        className="hidden lg:grid"
      >
        {(onClose) => <BalanceCard balance={balance ?? 0} onClose={onClose} />}
      </AccountFigure>
      <AccountFigure
        name={t('Closed today')}
        value={<Gain value={today} text={formatGain(today)} />}
        className="hidden sm:grid"
      >
        {(onClose) => <TodayCard onClose={onClose} />}
      </AccountFigure>
      <AccountFigure
        name={t('Open profit')}
        value={<Gain value={open} text={formatGain(open)} />}
        className="hidden sm:grid"
      >
        {(onClose) => <OpenCard onClose={onClose} />}
      </AccountFigure>
    </div>
  );
}
