import { CandlestickChart, History } from 'lucide-react';
import { type ReactElement, useMemo, useState } from 'react';

import { useAccountHistory } from '@/api/desk';
import { PanelBar, PanelBody } from '@/components/desk/PanelBar';
import { useTrades } from '@/api/queries';
import type { AccountTrade } from '@/api/types';
import { OwnerBadge, ownerName } from '@/components/account/OwnerBadge';
import { Choice } from '@/components/Choice';
import { useDetail } from '@/components/detail/context';
import { fromAccount } from '@/components/detail/convert';
import { TradeDetail } from '@/components/detail/TradeDetail';
import { Gain } from '@/components/Gain';
import { Loaded } from '@/components/Loaded';
import { showMarket } from '@/components/market/active';
import { Nothing } from '@/components/Nothing';
import { Side } from '@/components/Side';
import { DataTable } from '@/components/table/DataTable';
import type { Column } from '@/components/table/types';
import { TradeTable } from '@/components/TradeTable';
import { formatGain, formatMoment, formatNumber, formatPrice } from '@/lib/format';
import { t } from '@/lib/i18n';
import { markTrades } from '@/lib/marks';

const PERIODS = [
  ['1', t('Today')],
  ['7', t('7 days')],
  ['30', t('30 days')],
  ['365', t('1 year')],
] as const;
type Days = (typeof PERIODS)[number][0];

const COLUMNS: Column<AccountTrade>[] = [
  {
    title: t('Closed'),
    cell: ({ closed }) => formatMoment(closed),
    sortBy: (x) => x.closed,
  },
  { title: t('Market'), cell: ({ symbol }) => <b>{symbol}</b>, sortBy: (x) => x.symbol },
  {
    from: 'md',
    title: t('Direction'),
    cell: ({ side }) => <Side side={side} />,
    sortBy: (x) => x.side,
  },
  {
    title: t('Lot'),
    numeric: true,
    cell: ({ volume }) => formatNumber(volume),
    sortBy: (x) => x.volume,
  },
  {
    from: 'xl',
    title: t('Entry'),
    numeric: true,
    cell: ({ price }) => formatPrice(price),
  },
  {
    from: 'xl',
    title: t('Exit'),
    numeric: true,
    cell: ({ exit_price }) => formatPrice(exit_price),
  },
  {
    from: 'xl',
    title: t('Costs'),
    numeric: true,
    cell: ({ costs, swap }) => formatGain(costs + swap),
  },
  {
    title: t('Result'),
    numeric: true,
    cell: ({ pnl }) => <Gain value={pnl} text={formatGain(pnl)} />,
    sortBy: (x) => x.pnl,
  },
  {
    from: 'lg',
    title: t('By'),
    cell: ({ owner }) => <OwnerBadge owner={owner} />,
    sortBy: (x) => x.owner,
  },
];

function Trades({ trades }: { trades: AccountTrade[] }): ReactElement {
  const show = useDetail();
  const mark = useMemo(() => markTrades(trades), [trades]);
  return (
    <DataTable
      caption={t('Trade history')}
      columns={COLUMNS}
      rows={trades}
      rowKey={({ ticket }) => ticket}
      mark={mark}
      onOpen={(trade) =>
        show({
          title: t('Trade in {name}', { name: trade.symbol }),
          about: `${ownerName(trade.owner)}, ${t('Ticket {n}', { n: trade.ticket })}`,
          body: <TradeDetail trade={fromAccount(trade)} />,
          ai: { topic: 'trade', facts: trade },
        })
      }
      rowMenu={({ symbol }) => [
        {
          text: t('Show {name} in the main chart', { name: symbol }),
          Icon: CandlestickChart,
          run: () => showMarket(symbol),
        },
      ]}
    />
  );
}

/** Practice mode has no account at a broker, only the journal of the bot. */
function OfTheBot(): ReactElement {
  const trades = useTrades();
  return (
    <Loaded query={trades}>{(all) => <TradeTable trades={all.slice(0, 200)} />}</Loaded>
  );
}

/** Every closed trade of the account, with its sum. */
export function HistoryPanel(): ReactElement {
  const [days, setDays] = useState<Days>('30');
  const { data, error } = useAccountHistory(Number(days));
  if (error) return <OfTheBot />;
  const trades = data?.trades ?? [];
  const sum = trades.reduce((total, { pnl }) => total + pnl, 0);
  return (
    <PanelBody
      bar={
        <PanelBar>
          <Choice label={t('Period')} options={PERIODS} value={days} onPick={setDays} />
          <span className="ml-auto text-muted-foreground">
            {t('{n} trades', { n: trades.length })}
          </span>
          <Gain value={sum} text={formatGain(sum)} className="font-medium" />
        </PanelBar>
      }
    >
      {trades.length ? (
        <Trades trades={trades} />
      ) : (
        <Nothing Icon={History} title={t('No trades here')}>
          {t('Choose a longer period or another market.')}
        </Nothing>
      )}
    </PanelBody>
  );
}
