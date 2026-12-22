import { Filter as FilterIcon } from 'lucide-react';
import type { ReactElement } from 'react';

import type { Comparison } from '@/api/types';
import { Sparkline } from '@/components/charts/Sparkline';
import { Gain } from '@/components/Gain';
import { DataTable } from '@/components/table/DataTable';
import type { Column } from '@/components/table/types';
import { formatGain, formatNumber, formatPercent, formatR } from '@/lib/format';
import { t } from '@/lib/i18n';
import { strategyLabel } from '@/lib/names';

import { type Filter, useResults } from './context';

type By = 'strategy' | 'symbol';

const nameOf = (by: By, id: string): string =>
  by === 'strategy' ? strategyLabel(id).name : id;

function columnsFor(by: By): Column<Comparison>[] {
  return [
    {
      title: by === 'strategy' ? t('Strategy') : t('Market'),
      cell: ({ name }) => <b>{nameOf(by, name)}</b>,
      sortBy: ({ name }) => nameOf(by, name),
    },
    {
      title: t('Course'),
      cell: ({ curve }) => <Sparkline values={curve} className="h-5 w-24" />,
    },
    {
      title: t('Trades'),
      numeric: true,
      cell: ({ trades }) => formatNumber(trades, 0),
      sortBy: (x) => x.trades,
    },
    {
      title: t('Won'),
      numeric: true,
      cell: ({ win_rate }) => formatPercent((win_rate ?? NaN) * 100, 0),
      sortBy: (x) => x.win_rate,
    },
    {
      title: t('Profit factor'),
      numeric: true,
      cell: ({ profit_factor }) => formatNumber(profit_factor),
      sortBy: (x) => x.profit_factor,
    },
    {
      title: t('Average'),
      numeric: true,
      cell: ({ expectancy_r }) => formatR(expectancy_r),
      sortBy: (x) => x.expectancy_r,
    },
    {
      title: t('Result'),
      numeric: true,
      cell: ({ pnl }) => <Gain value={pnl} text={formatGain(pnl)} />,
      sortBy: (x) => x.pnl,
    },
  ];
}

const COLUMNS = { strategy: columnsFor('strategy'), symbol: columnsFor('symbol') };

/** The same figures for every strategy or every market, side by side. */
function ComparisonTable({ by, rows }: { by: By; rows: Comparison[] }): ReactElement {
  const { filter, setFilter } = useResults();
  const only = (name: string): Filter => ({ ...filter, [by]: name });
  return (
    <DataTable
      caption={by === 'strategy' ? t('By strategy') : t('By market')}
      columns={COLUMNS[by]}
      rows={rows}
      rowKey={({ name }) => name}
      rowMenu={({ name }) => [
        {
          text: t('Show only {name}', { name: nameOf(by, name) }),
          Icon: FilterIcon,
          run: () => setFilter(only(name)),
        },
      ]}
    />
  );
}

export const StrategiesView = (): ReactElement => (
  <ComparisonTable by="strategy" rows={useResults().report.strategies} />
);

export const MarketsView = (): ReactElement => (
  <ComparisonTable by="symbol" rows={useResults().report.markets} />
);
