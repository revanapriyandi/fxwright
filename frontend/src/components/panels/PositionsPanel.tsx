import { CandlestickChart, Coffee, X } from 'lucide-react';
import type { ReactElement } from 'react';

import { useAccount } from '@/api/desk';
import type { PendingOrder } from '@/api/types';
import { useTrading } from '@/components/account/actions';
import { OwnerBadge } from '@/components/account/OwnerBadge';
import { type OpenPosition, usePositions } from '@/components/account/usePositions';
import { useDetail } from '@/components/detail/context';
import { fromPosition } from '@/components/detail/convert';
import { TradeDetail } from '@/components/detail/TradeDetail';
import { Gain } from '@/components/Gain';
import { showMarket } from '@/components/market/active';
import type { Menu } from '@/components/menu/types';
import { Nothing } from '@/components/Nothing';
import { Side } from '@/components/Side';
import { DataTable } from '@/components/table/DataTable';
import type { Column } from '@/components/table/types';
import { formatGain, formatMoment, formatNumber, formatPrice } from '@/lib/format';
import { t } from '@/lib/i18n';
import { markPosition } from '@/lib/marks';
import { strategyLabel } from '@/lib/names';

import { PriceTrack } from './PriceTrack';

const COLUMNS: Column<OpenPosition>[] = [
  { title: t('Market'), cell: ({ symbol }) => <b>{symbol}</b>, sortBy: (x) => x.symbol },
  {
    title: t('Direction'),
    cell: ({ side }) => <Side side={side} />,
    sortBy: (x) => x.side,
  },
  { title: t('Lot'), numeric: true, cell: ({ volume }) => formatNumber(volume) },
  {
    from: 'lg',
    title: t('Entry'),
    numeric: true,
    cell: ({ price }) => formatPrice(price),
  },
  { title: t('Now'), numeric: true, cell: ({ now }) => formatPrice(now) },
  { title: t('Stop'), numeric: true, cell: ({ sl }) => formatPrice(sl) },
  { title: t('Target'), numeric: true, cell: ({ tp }) => formatPrice(tp) },
  { from: 'lg', title: t('Stop to target'), cell: (x) => <PriceTrack position={x} /> },
  {
    title: t('Profit'),
    numeric: true,
    cell: ({ profit }) => <Gain value={profit} text={formatGain(profit)} />,
    sortBy: (x) => x.profit,
  },
  {
    from: 'lg',
    title: t('By'),
    cell: ({ owner }) => <OwnerBadge owner={owner} />,
    sortBy: (x) => x.owner,
  },
  {
    from: 'xl',
    title: t('Strategy'),
    cell: ({ strategy }) => (strategy ? strategyLabel(strategy).name : '–'),
  },
  {
    from: 'xl',
    title: t('Opened'),
    cell: ({ opened }) => formatMoment(opened),
    sortBy: (x) => x.opened,
  },
];

const PENDING: Column<PendingOrder>[] = [
  { title: t('Market'), cell: ({ symbol }) => <b>{symbol}</b> },
  { title: t('Kind of order'), cell: ({ kind }) => kind },
  { title: t('Lot'), numeric: true, cell: ({ volume }) => formatNumber(volume) },
  { title: t('Price'), numeric: true, cell: ({ price }) => formatPrice(price) },
  { title: t('Now'), numeric: true, cell: ({ now }) => formatPrice(now) },
  { title: t('Stop'), numeric: true, cell: ({ sl }) => formatPrice(sl) },
  { title: t('Target'), numeric: true, cell: ({ tp }) => formatPrice(tp) },
  { title: t('By'), cell: ({ owner }) => <OwnerBadge owner={owner} /> },
  { title: t('Since'), cell: ({ created }) => formatMoment(created) },
];

const showEntry = (symbol: string): Menu[number] => ({
  text: t('Show {name} in the main chart', { name: symbol }),
  Icon: CandlestickChart,
  run: () => showMarket(symbol),
});

/** Everything that is open or waiting, by the bot, by hand or by another robot. */
export function PositionsPanel(): ReactElement {
  const positions = usePositions();
  const { data, isSuccess } = useAccount();
  const { close, change } = useTrading();
  const show = useDetail();
  const pending = data?.pending ?? [];
  if (!positions.length && !pending.length) {
    return (
      <Nothing Icon={Coffee} title={t('No open positions')}>
        {t('Most of the time the AI waits. That is part of the plan.')}
      </Nothing>
    );
  }
  const menu = (position: OpenPosition): Menu => [
    showEntry(position.symbol),
    // Practice trades belong to the bot alone.
    ...(isSuccess
      ? [
          {
            text: t('Close the position'),
            Icon: X,
            run: () => void close(position),
          },
        ]
      : []),
  ];
  return (
    <div className="h-full overflow-auto">
      {positions.length > 0 && (
        <DataTable
          caption={t('Open positions')}
          className="h-auto"
          columns={COLUMNS}
          rows={positions}
          rowKey={({ ticket }) => ticket}
          rowMenu={menu}
          mark={markPosition}
          onOpen={(position) =>
            show({
              title: t('Open trade in {name}', { name: position.symbol }),
              about: t('Ticket {n}', { n: position.ticket }),
              body: <TradeDetail trade={fromPosition(position)} />,
              ai: { topic: 'position', facts: position },
            })
          }
        />
      )}
      {pending.length > 0 && (
        <>
          <h3 className="border-t px-3 py-2 text-xs font-medium">
            {t('Waiting orders')}
          </h3>
          <DataTable
            caption={t('Waiting orders')}
            className="h-auto"
            columns={PENDING}
            rows={pending}
            rowKey={({ ticket }) => ticket}
            rowMenu={({ symbol, ticket }) => [
              showEntry(symbol),
              {
                text: t('Cancel this order'),
                Icon: X,
                run: () => change.mutate({ action: 'cancel', ticket }),
              },
            ]}
          />
        </>
      )}
    </div>
  );
}
