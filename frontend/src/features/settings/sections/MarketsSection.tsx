import { HandCoins } from 'lucide-react';
import { type ReactElement, useMemo } from 'react';

import type { Instrument } from '@/api/types';
import { useDetail } from '@/components/detail/context';
import { MarketDetail } from '@/components/detail/MarketDetail';
import { COSTS } from '@/components/forms/fields/costs';
import { MarketsEditor } from '@/components/forms/markets/MarketsEditor';
import type { Draft } from '@/components/forms/useDraft';
import { MARKET_COLUMNS } from '@/components/market/columns';
import { FilterBar } from '@/components/market/FilterBar';
import { useMarketFilter } from '@/components/market/useMarketFilter';
import { markOf } from '@/components/market/verdicts';
import { Note } from '@/components/Note';
import { Panel } from '@/components/Panel';
import { DataTable } from '@/components/table/DataTable';
import type { Column } from '@/components/table/types';
import { Switch } from '@/components/ui/switch';
import { t } from '@/lib/i18n';

import { FieldGroup } from '../FieldGroup';
import { Across } from '../Group';
import type { SectionProps } from '../types';
import { useStrategyAdvice } from '../useStrategyAdvice';

/** Switch a market on or off for the bot. New ones start like the first one. */
function toggle({ values, set }: Draft, name: string, strategies: string[]): void {
  const { markets } = values;
  const rest = markets.filter(({ symbol }) => symbol !== name);
  if (rest.length < markets.length) {
    if (rest.length) set('markets', rest); // the bot needs at least one
    return;
  }
  const timeframe = markets[0]?.timeframe ?? 'H1';
  set('markets', [...markets, { symbol: name, timeframe, strategies }]);
}

function BrokerMarkets({ draft, settings }: SectionProps) {
  const { filter, setFilter, shown, groups, total, error } = useMarketFilter();
  const show = useDetail();
  const { markets } = draft.values;
  const columns = useMemo((): Column<Instrument>[] => {
    const active = new Set(markets.map(({ symbol }) => symbol));
    const [name, ...others] = MARKET_COLUMNS;
    return [
      name,
      {
        title: t('AI trades it'),
        cell: ({ name: symbol, tradable }) => (
          // eslint-disable-next-line jsx-a11y/no-static-element-interactions, jsx-a11y/click-events-have-key-events
          <span onClick={(event) => event.stopPropagation()}>
            <Switch
              size="sm"
              aria-label={t('Let the AI trade {name}', { name: symbol })}
              disabled={!tradable}
              checked={active.has(symbol)}
              onCheckedChange={() => toggle(draft, symbol, settings.strategies)}
            />
          </span>
        ),
        sortBy: ({ name: symbol }) => (active.has(symbol) ? 1 : 0),
      },
      ...others,
    ];
  }, [markets, draft, settings.strategies]);
  return (
    <Panel
      title={t('Every market of your broker')}
      hint={t(
        'Switch on what the AI may trade. Markets that suit your account are marked.',
      )}
      flush
    >
      <FilterBar filter={filter} groups={groups} count={total} onChange={setFilter} />
      {error && <Note tone="bad">{error.message}</Note>}
      <DataTable
        caption={t('Every market of your broker')}
        className="h-[26rem]"
        columns={columns}
        rows={shown}
        rowKey={({ name }) => name}
        mark={({ rating }) => markOf(rating)}
        onOpen={(market) =>
          show({
            title: market.name,
            about: market.description,
            body: <MarketDetail market={market} />,
          })
        }
      />
    </Panel>
  ) satisfies ReactElement;
}

export function MarketsSection({ draft, settings }: SectionProps): ReactElement {
  const advice = useStrategyAdvice();
  return (
    <>
      <Across>
        <BrokerMarkets draft={draft} settings={settings} />
        <h2 className="px-1 pt-2 text-sm font-medium">{t('Active for the AI')}</h2>
        <MarketsEditor draft={draft} strategies={settings.strategies} advice={advice} />
      </Across>
      <FieldGroup
        title={t('Costs in tests')}
        Icon={HandCoins}
        hint={t('Used for learning and replays. Better too high than too low.')}
        draft={draft}
        fields={COSTS}
      />
    </>
  );
}
