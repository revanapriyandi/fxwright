import { Bell, CandlestickChart, ShoppingCart } from 'lucide-react';
import type { ReactElement } from 'react';

import type { Instrument } from '@/api/types';
import { useAlertAdder } from '@/components/account/useAlertAdder';
import { useDetail } from '@/components/detail/context';
import { MarketDetail } from '@/components/detail/MarketDetail';
import { PanelBody } from '@/components/desk/PanelBar';
import { Placeholder } from '@/components/Placeholder';
import { Note } from '@/components/Note';
import { showMarket } from '@/components/market/active';
import { MARKET_COLUMNS } from '@/components/market/columns';
import { FilterBar } from '@/components/market/FilterBar';
import { useMarketFilter } from '@/components/market/useMarketFilter';
import { markOf } from '@/components/market/verdicts';
import type { Menu } from '@/components/menu/types';
import { DataTable } from '@/components/table/DataTable';
import { useTicket } from '@/components/trade/context';
import { t } from '@/lib/i18n';

/** Everything the broker offers, live. Markets that suit the account are marked. */
export function MarketsPanel(): ReactElement {
  const { filter, setFilter, shown, groups, total, error, isLoading } = useMarketFilter();
  const show = useDetail();
  const ticket = useTicket();
  const addAlert = useAlertAdder();
  const menu = ({ name, tradable, bid }: Instrument): Menu => [
    {
      text: t('Show {name} in the main chart', { name }),
      Icon: CandlestickChart,
      run: () => showMarket(name),
    },
    {
      text: t('New order'),
      Icon: ShoppingCart,
      disabled: !tradable,
      run: () => ticket({ symbol: name }),
    },
    {
      text: t('Alert 0.5% higher'),
      Icon: Bell,
      run: () => addAlert({ symbol: name, price: bid * 1.005, note: '' }),
    },
  ];
  const bar = (
    <FilterBar filter={filter} groups={groups} count={total} onChange={setFilter} />
  );
  return (
    <PanelBody bar={bar}>
      {error && <Note tone="bad">{error.message}</Note>}
      {isLoading && !error && <Placeholder />}
      <DataTable
        caption={t('Markets')}
        columns={MARKET_COLUMNS}
        rows={shown}
        rowKey={({ name }) => name}
        mark={({ rating }) => markOf(rating)}
        rowMenu={menu}
        onOpen={(market) =>
          show({
            title: market.name,
            about: market.description,
            body: <MarketDetail market={market} />,
            ai: { topic: 'market', facts: market },
          })
        }
      />
    </PanelBody>
  );
}
