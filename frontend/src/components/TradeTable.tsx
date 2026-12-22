import { CandlestickChart, Copy } from 'lucide-react';
import { type ReactElement, useMemo } from 'react';
import { useNavigate } from 'react-router';
import { toast } from 'sonner';

import type { Trade } from '@/api/types';
import {
  formatGain,
  formatMoment,
  formatMoney,
  formatNumber,
  formatR,
} from '@/lib/format';
import { t } from '@/lib/i18n';
import { markTrades } from '@/lib/marks';
import { strategyLabel } from '@/lib/names';

import { useDetail } from './detail/context';
import { fromBot } from './detail/convert';
import { TradeDetail } from './detail/TradeDetail';
import { Gain } from './Gain';
import type { Menu } from './menu/types';
import { Side } from './Side';
import { DataTable } from './table/DataTable';
import type { Column } from './table/types';

const COLUMNS: Column<Trade>[] = [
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
    from: 'lg',
    title: t('Strategy'),
    cell: ({ strategy }) => strategyLabel(strategy).name,
    sortBy: (x) => strategyLabel(x.strategy).name,
  },
  {
    title: t('Lot'),
    numeric: true,
    cell: ({ volume }) => formatNumber(volume),
    sortBy: (x) => x.volume,
  },
  {
    from: 'xl',
    title: t('Risked'),
    numeric: true,
    cell: ({ risk_money }) => formatMoney(risk_money),
    sortBy: (x) => x.risk_money,
  },
  {
    from: 'md',
    title: t('In R'),
    numeric: true,
    cell: ({ r }) => formatR(r),
    sortBy: (x) => x.r,
  },
  {
    title: t('Result'),
    numeric: true,
    cell: ({ pnl }) => <Gain value={pnl} text={formatGain(pnl)} />,
    sortBy: (x) => x.pnl,
  },
];

const describe = ({ closed, symbol, strategy, volume, pnl, r }: Trade): string =>
  [
    formatMoment(closed),
    symbol,
    strategyLabel(strategy).name,
    formatNumber(volume),
    formatGain(pnl),
    formatR(r),
  ].join('\t');

interface Props {
  trades: Trade[];
  /** More entries for a right click on a trade. */
  menu?: (trade: Trade) => Menu;
}

export function TradeTable({ trades, menu }: Props): ReactElement {
  const navigate = useNavigate();
  const show = useDetail();
  const mark = useMemo(() => markTrades(trades), [trades]);
  const rowMenu = (trade: Trade): Menu => [
    {
      text: t('Open {name} in the terminal', { name: trade.symbol }),
      Icon: CandlestickChart,
      run: () => void navigate(`/market/${encodeURIComponent(trade.symbol)}`),
    },
    ...(menu?.(trade) ?? []),
    'line',
    {
      text: t('Copy this row'),
      Icon: Copy,
      run: () => {
        void navigator.clipboard
          .writeText(describe(trade))
          .then(() => toast.success(t('Copied')));
      },
    },
  ];
  return (
    <DataTable
      caption={t('Closed trades')}
      columns={COLUMNS}
      rows={trades}
      rowKey={(trade) => trade.tag}
      rowMenu={rowMenu}
      mark={mark}
      onOpen={(trade) =>
        show({
          title: t('Trade in {name}', { name: trade.symbol }),
          about: strategyLabel(trade.strategy).name,
          body: <TradeDetail trade={fromBot(trade)} />,
          ai: { topic: 'trade', facts: trade },
        })
      }
    />
  );
}
