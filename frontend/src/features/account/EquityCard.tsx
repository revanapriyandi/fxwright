import type { ReactElement } from 'react';

import { useAccount } from '@/api/desk';
import { useReport } from '@/api/queries';
import { usePositions } from '@/components/account/usePositions';
import { TimeChart } from '@/components/charts/TimeChart';
import { Definitions } from '@/components/Definitions';
import { Gain } from '@/components/Gain';
import { formatGain, formatMoney, formatPercent } from '@/lib/format';
import { t } from '@/lib/i18n';

import { More } from './Lines';

const DAYS = 30;

interface Props {
  equity: number;
  balance: number;
  onClose: () => void;
}

function Curve(): ReactElement | null {
  const { data } = useReport({ days: DAYS });
  if (!data || data.equity.length < 2) return null;
  return (
    <TimeChart
      label={t('Equity')}
      rows={data.equity.map(([time, equity]) => ({ time, equity }))}
      format={(value) => formatMoney(value)}
      series={[
        { key: 'equity', name: t('Equity'), color: 'var(--series-1)', area: true },
      ]}
      className="h-36"
    />
  );
}

/** What the account would be worth if every position were closed now. */
export function EquityCard({ equity, balance, onClose }: Props): ReactElement {
  const account = useAccount().data?.account;
  const open = usePositions().reduce((sum, { profit, swap }) => sum + profit + swap, 0);
  const rows: [string, ReactElement | string][] = [
    [t('Balance'), formatMoney(balance)],
    [t('Open profit'), <Gain key="open" value={open} text={formatGain(open)} />],
  ];
  if (account) {
    const { credit, margin, margin_free, margin_level } = account;
    if (credit) rows.push([t('Credit'), formatMoney(credit)]);
    rows.push([t('Equity'), formatMoney(equity)]);
    rows.push([t('Margin in use'), formatMoney(margin)]);
    rows.push([t('Free margin'), formatMoney(margin_free)]);
    if (margin) rows.push([t('Margin level'), formatPercent(margin_level, 0)]);
  }
  return (
    <>
      <Curve />
      <Definitions items={rows} />
      <More to="/settings/risk" onClose={onClose}>
        {t('Change the limits')}
      </More>
    </>
  );
}
