import type { ReactElement } from 'react';

import { useCosts } from '@/api/lab';
import type { MarketCost } from '@/api/types';
import { HelpTip } from '@/components/HelpTip';
import { Loaded } from '@/components/Loaded';
import { useStatus } from '@/components/status';
import { DataTable } from '@/components/table/DataTable';
import type { Column, Mark } from '@/components/table/types';
import { formatMoney, formatNumber, formatPercent } from '@/lib/format';
import { t } from '@/lib/i18n';
import { pipSize } from '@/lib/pip';

const WIDE = 1.5;
const share = (value: number | null): string =>
  value === null ? '–' : formatPercent(value * 100);
const pips = (row: MarketCost, value: number | null): string =>
  value === null ? '–' : formatNumber(value / pipSize(row.tick_size), 1);

function markOf({ spread_now: now, usual_spread: usual }: MarketCost): Mark | null {
  if (now === null || usual <= 0 || now < usual * WIDE) return null;
  const text = t('The spread is {n} times the usual one right now.', {
    n: formatNumber(now / usual, 1),
  });
  return { tone: 'warn', text };
}

function columnsFor(currency: string): Column<MarketCost>[] {
  return [
    {
      title: t('Market'),
      cell: (row) =>
        row.mine ? <b className="font-semibold">{row.symbol}</b> : row.symbol,
      sortBy: (row) => row.symbol,
      wide: true,
    },
    {
      title: t('Each trade'),
      help: t(
        'Spread, slippage and commission, as a part of what is at risk with a stop two usual bars away. A strategy has to earn more than that.',
      ),
      numeric: true,
      cell: (row) => share(row.cost_r),
      sortBy: (row) => row.cost_r,
    },
    {
      title: t('Night, buy'),
      help: t('What the broker charges for each night, as a part of the same risk.'),
      numeric: true,
      cell: (row) => share(row.night_buy_r),
      sortBy: (row) => row.night_buy_r,
    },
    {
      title: t('Night, sell'),
      numeric: true,
      cell: (row) => share(row.night_sell_r),
      sortBy: (row) => row.night_sell_r,
    },
    {
      title: t('Spread now'),
      help: t('In pips.'),
      numeric: true,
      cell: (row) => pips(row, row.spread_now),
      from: 'md',
    },
    {
      title: t('Usual'),
      numeric: true,
      cell: (row) => pips(row, row.usual_spread),
      from: 'md',
    },
    {
      title: t('Smallest trade'),
      help: t('What opening and closing the smallest lot costs.'),
      numeric: true,
      cell: (row) => formatMoney(row.cost_money, currency),
      sortBy: (row) => row.cost_money,
      from: 'lg',
    },
  ];
}

/** What trading costs in each market. The cheapest one is the easiest to earn in. */
export function Costs(): ReactElement {
  const { beat } = useStatus();
  const query = useCosts();
  return (
    <Loaded query={query}>
      {({ timeframe, rows }) => (
        <div className="flex h-full flex-col">
          <p className="flex items-center gap-1 px-3 pt-2 text-xs text-muted-foreground">
            {t('Your markets are bold. Measured on {timeframe} bars.', { timeframe })}
            <HelpTip
              about={t('Costs')}
              text={t(
                'Costs are certain, profits are not. In our tests the rules earned almost nothing before costs, so a market that costs half as much makes more of a difference than another indicator.',
              )}
            />
          </p>
          <DataTable
            caption={t('Costs')}
            className="min-h-0 flex-1"
            columns={columnsFor(beat.currency ?? '')}
            rows={[...rows].sort((a, b) => (a.cost_r ?? 9) - (b.cost_r ?? 9))}
            rowKey={(row) => row.symbol}
            mark={markOf}
          />
        </div>
      )}
    </Loaded>
  );
}
