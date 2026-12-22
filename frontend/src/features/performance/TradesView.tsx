import { Download, Filter as FilterIcon } from 'lucide-react';
import { type ReactElement, useState } from 'react';

import type { Trade } from '@/api/types';
import type { Menu } from '@/components/menu/types';
import { TradeTable } from '@/components/TradeTable';
import { Button } from '@/components/ui/button';
import { download, toCsv } from '@/lib/csv';
import { t } from '@/lib/i18n';
import { strategyLabel } from '@/lib/names';

import { useResults } from './context';

const FIRST = 100;
const MORE = 200;
const HEAD = [
  'closed',
  'opened',
  'symbol',
  'strategy',
  'side',
  'lot',
  'risk',
  'result',
  'r',
];

const iso = (seconds: number): string => new Date(seconds * 1000).toISOString();

function exportTrades(trades: Trade[]): void {
  const rows = trades.map((x) => [
    iso(x.closed),
    iso(x.created),
    x.symbol,
    x.strategy,
    x.side > 0 ? 'buy' : 'sell',
    x.volume,
    x.risk_money,
    x.pnl,
    x.r,
  ]);
  download('fxwright-trades.csv', toCsv([HEAD, ...rows]));
}

/** Every closed trade that the filter lets through. */
export function TradesView(): ReactElement {
  const { trades, filter, setFilter } = useResults();
  const [shown, setShown] = useState(FIRST);
  const rest = trades.length - shown;
  const menu = ({ symbol, strategy }: Trade): Menu => [
    {
      text: t('Show only {name}', { name: symbol }),
      Icon: FilterIcon,
      run: () => setFilter({ ...filter, symbol }),
    },
    {
      text: t('Show only {name}', { name: strategyLabel(strategy).name }),
      Icon: FilterIcon,
      run: () => setFilter({ ...filter, strategy }),
    },
    {
      text: t('Download as CSV'),
      Icon: Download,
      run: () => exportTrades(trades),
    },
  ];
  return (
    <div className="flex h-full flex-col">
      <div className="min-h-0 flex-1">
        <TradeTable trades={trades.slice(0, shown)} menu={menu} />
      </div>
      <div className="flex h-8 shrink-0 items-center gap-2 overflow-x-auto border-t px-2 text-xs whitespace-nowrap text-muted-foreground [scrollbar-width:none]">
        {t('{n} trades', { n: trades.length })}
        {rest > 0 && (
          <Button variant="ghost" size="xs" onClick={() => setShown(shown + MORE)}>
            {t('Show {n} more', { n: Math.min(MORE, rest) })}
          </Button>
        )}
        <Button
          variant="ghost"
          size="xs"
          className="ml-auto"
          disabled={!trades.length}
          onClick={() => exportTrades(trades)}
        >
          <Download /> {t('Download as CSV')}
        </Button>
      </div>
    </div>
  );
}
