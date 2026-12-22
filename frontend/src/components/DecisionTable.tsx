import { CandlestickChart, ListTodo } from 'lucide-react';
import type { ReactElement } from 'react';

import type { Decision } from '@/api/types';
import { formatMoment } from '@/lib/format';
import { t, tx } from '@/lib/i18n';
import { markDecision } from '@/lib/marks';

import { useDetail } from './detail/context';
import { DecisionDetail } from './detail/DecisionDetail';
import { showMarket } from './market/active';
import type { Menu } from './menu/types';
import { Nothing } from './Nothing';
import { OutcomeBadge } from './OutcomeBadge';
import { DataTable } from './table/DataTable';
import type { Column } from './table/types';

const COLUMNS: Column<Decision>[] = [
  { title: t('Time'), cell: ({ time }) => formatMoment(time), sortBy: (x) => x.time },
  { title: t('Market'), cell: ({ symbol }) => <b>{symbol}</b>, sortBy: (x) => x.symbol },
  {
    title: t('Decision'),
    cell: ({ outcome }) => <OutcomeBadge value={outcome} />,
    sortBy: (x) => x.outcome,
  },
  { title: t('Reasons'), wide: true, cell: ({ reasons }) => reasons.map(tx).join('; ') },
];

interface Props {
  items: Decision[];
  /** More entries for a right click on a decision. */
  menu?: (decision: Decision) => Menu;
}

/** What the bot decided for each closed bar. A click shows every reason and the prices. */
export function DecisionTable({ items, menu }: Props): ReactElement {
  const show = useDetail();
  if (!items.length) {
    return (
      <Nothing Icon={ListTodo} title={t('No decisions yet')}>
        {t('The first one comes when the next bar closes.')}
      </Nothing>
    );
  }
  return (
    <DataTable
      caption={t('Decisions')}
      columns={COLUMNS}
      rows={items}
      rowKey={({ time, symbol }) => `${time}-${symbol}`}
      mark={markDecision}
      onOpen={(decision) =>
        show({
          title: t('Decision for {name}', { name: decision.symbol }),
          about: formatMoment(decision.time),
          body: <DecisionDetail decision={decision} />,
          ai: { topic: 'decision', facts: decision },
        })
      }
      rowMenu={(decision) => [
        {
          text: t('Show {name} in the main chart', { name: decision.symbol }),
          Icon: CandlestickChart,
          run: () => showMarket(decision.symbol),
        },
        ...(menu?.(decision) ?? []),
      ]}
    />
  );
}
