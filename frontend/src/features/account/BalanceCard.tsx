import { type ReactElement, useState } from 'react';

import { useAccountHistory } from '@/api/desk';
import type { AccountHistory, LedgerEntry } from '@/api/types';
import { TimeChart } from '@/components/charts/TimeChart';
import { Choice } from '@/components/Choice';
import { Definitions } from '@/components/Definitions';
import { Gain } from '@/components/Gain';
import { Loaded } from '@/components/Loaded';
import { formatGain, formatMoment, formatMoney } from '@/lib/format';
import { t } from '@/lib/i18n';
import { useNow } from '@/lib/useNow';

import { amountOf, steps, sumUp } from './ledger';
import { Lines, More } from './Lines';

const PERIODS = [
  ['7', t('7 days')],
  ['30', t('30 days')],
  ['90', t('90 days')],
  ['3650', t('All')],
] as const;
type Days = (typeof PERIODS)[number][0];

const LATEST = 20;

function nameOf({ kind, symbol, result }: LedgerEntry): string {
  if (kind === 'trade') return symbol;
  return result >= 0 ? t('Deposit') : t('Withdrawal');
}

const gain = (value: number): ReactElement => (
  <Gain value={value} text={formatGain(value)} />
);

function Content({ data, balance }: { data: AccountHistory; balance: number }) {
  const now = useNow();
  const { ledger } = data;
  const { start, deposits, withdrawals, result, swap, costs } = sumUp(ledger, balance);
  return (
    <>
      {ledger.length > 0 && (
        <TimeChart
          label={t('Balance')}
          rows={steps(ledger, balance, now)}
          format={(value) => formatMoney(value)}
          series={[
            { key: 'balance', name: t('Balance'), color: 'var(--series-1)', area: true },
          ]}
          className="h-36"
        />
      )}
      <Definitions
        items={[
          [t('At the beginning'), formatMoney(start)],
          [t('Deposits'), gain(deposits)],
          [t('Withdrawals'), gain(withdrawals)],
          [t('Result of trades'), gain(result)],
          [t('Overnight interest (swap)'), gain(swap)],
          [t('Commission and fees'), gain(costs)],
          [t('Now'), <b key="now">{formatMoney(balance)}</b>],
        ]}
      />
      {ledger.length > 0 && (
        <Lines
          items={ledger.slice(0, LATEST).map((entry) => ({
            id: entry.ticket,
            name: nameOf(entry),
            about: formatMoment(entry.time),
            value: gain(amountOf(entry)),
          }))}
        />
      )}
    </>
  ) satisfies ReactElement;
}

/** Where the balance came from: money moved, trades, interest and costs. */
export function BalanceCard({
  balance,
  onClose,
}: {
  balance: number;
  onClose: () => void;
}): ReactElement {
  const [days, setDays] = useState<Days>('30');
  const history = useAccountHistory(Number(days));
  return (
    <>
      <Choice label={t('Period')} options={PERIODS} value={days} onPick={setDays} />
      <Loaded query={history} size="h-36">
        {(data) => <Content data={data} balance={balance} />}
      </Loaded>
      <More to="/performance" onClose={onClose}>
        {t('Open the performance')}
      </More>
    </>
  );
}
