import { Scale } from 'lucide-react';
import { type ReactElement, useMemo } from 'react';

import { type OpenPosition, usePositions } from '@/components/account/usePositions';
import { Nothing } from '@/components/Nothing';
import { DataTable } from '@/components/table/DataTable';
import type { Column, Mark } from '@/components/table/types';
import { formatNumber, formatPercent } from '@/lib/format';
import { t } from '@/lib/i18n';
import { cn } from '@/lib/utils';

interface Row {
  currency: string;
  /** Lots bought minus lots sold. */
  lots: number;
  markets: string[];
  share: number;
}

const PAIR = /^([A-Z]{3})([A-Z]{3})/;
const LARGE = 0.5;

/** Buying EURUSD means holding euros and owing dollars, so each position counts twice. */
function toRows(positions: OpenPosition[]): Row[] {
  const found = new Map<string, { lots: number; markets: Set<string> }>();
  const add = (currency: string, lots: number, symbol: string): void => {
    const row = found.get(currency) ?? { lots: 0, markets: new Set() };
    row.lots += lots;
    row.markets.add(symbol);
    found.set(currency, row);
  };
  for (const { symbol, side, volume } of positions) {
    const pair = PAIR.exec(symbol);
    if (pair) {
      add(pair[1], side * volume, symbol);
      add(pair[2], -side * volume, symbol);
    } else add(symbol, side * volume, symbol);
  }
  const total =
    [...found.values()].reduce((sum, { lots }) => sum + Math.abs(lots), 0) || 1;
  return [...found]
    .map(([currency, { lots, markets }]) => ({
      currency,
      lots,
      markets: [...markets],
      share: Math.abs(lots) / total,
    }))
    .toSorted((a, b) => b.share - a.share);
}

const COLUMNS: Column<Row>[] = [
  {
    title: t('Currency'),
    cell: ({ currency }) => <b>{currency}</b>,
    sortBy: (x) => x.currency,
  },
  {
    title: t('Net lots'),
    numeric: true,
    cell: ({ lots }) => (
      <span className={cn(lots > 0 ? 'text-up' : lots < 0 ? 'text-down' : undefined)}>
        {lots > 0 ? '+' : ''}
        {formatNumber(lots)}
      </span>
    ),
    sortBy: (x) => x.lots,
  },
  {
    title: t('Share'),
    cell: ({ share }) => (
      <span className="flex items-center gap-2">
        <span className="h-1.5 w-32 overflow-hidden rounded-full bg-muted">
          <span
            className="block h-full rounded-full bg-primary"
            style={{ width: `${share * 100}%` }}
          />
        </span>
        {formatPercent(share * 100, 0)}
      </span>
    ),
    sortBy: (x) => x.share,
  },
  { title: t('Through'), wide: true, cell: ({ markets }) => markets.join(', ') },
];

const mark = ({ share, markets }: Row): Mark | null =>
  share >= LARGE && markets.length > 1
    ? { tone: 'warn', text: t('Several positions depend on this one currency.') }
    : null;

/** Which currencies the open positions really depend on. */
export function ExposurePanel(): ReactElement {
  const positions = usePositions();
  const rows = useMemo(() => toRows(positions), [positions]);
  if (!rows.length) {
    return (
      <Nothing Icon={Scale} title={t('No exposure')}>
        {t('It appears with the first open position.')}
      </Nothing>
    );
  }
  return (
    <DataTable
      caption={t('Exposure')}
      columns={COLUMNS}
      rows={rows}
      rowKey={({ currency }) => currency}
      mark={mark}
    />
  );
}
