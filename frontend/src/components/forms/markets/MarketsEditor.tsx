import { Plus } from 'lucide-react';
import type { ReactElement } from 'react';

import type { MarketSettings } from '@/api/types';
import { t } from '@/lib/i18n';

import { Button } from '@/components/ui/button';
import type { Draft } from '../useDraft';
import { MarketCard } from './MarketCard';

const USUAL = /^(EURUSD|GBPUSD|AUDUSD|USDCAD|USDJPY)/i;

interface Props {
  draft: Draft;
  strategies: string[];
  /** Names the broker offers, during the setup. Later the server knows them. */
  symbols?: string[];
  /** What the evidence says about each strategy. */
  advice?: Partial<Record<string, string>>;
}

/** Which markets the bot watches, how long a bar is and which strategies it tries. */
export function MarketsEditor({
  draft,
  strategies,
  symbols,
  advice,
}: Props): ReactElement {
  const { markets } = draft.values;
  const save = (next: MarketSettings[]): void => draft.set('markets', next);

  const change = (index: number, update: Partial<MarketSettings>): void => {
    // Practice prices exist for one bar length at a time.
    const together = draft.get('broker.type') === 'practice' && 'timeframe' in update;
    save(
      markets.map((one, i) => (i === index || together ? { ...one, ...update } : one)),
    );
  };
  const add = (): void => {
    const used = new Set(markets.map((market) => market.symbol));
    const symbol =
      (symbols ?? []).find((name) => USUAL.test(name) && !used.has(name)) ?? '';
    save([...markets, { symbol, timeframe: markets[0]?.timeframe ?? 'H1', strategies }]);
  };

  return (
    <div className="grid items-start gap-2 [grid-template-columns:repeat(auto-fit,minmax(min(100%,26rem),1fr))]">
      {markets.map((market, index) => (
        <MarketCard
          key={index}
          market={market}
          strategies={strategies}
          symbols={symbols}
          advice={advice}
          error={draft.errors.find((e) => e.path.startsWith(`markets.${index}`))?.message}
          onChange={(update) => change(index, update)}
          onRemove={
            markets.length > 1
              ? () => save(markets.filter((_, i) => i !== index))
              : undefined
          }
        />
      ))}
      <Button
        variant="outline"
        className="col-span-full justify-self-start"
        onClick={add}
      >
        <Plus />
        {t('Add a market')}
      </Button>
    </div>
  );
}
