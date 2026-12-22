import { Trash2 } from 'lucide-react';
import type { ReactElement } from 'react';

import type { MarketSettings } from '@/api/types';
import { Button } from '@/components/ui/button';
import { t, tx } from '@/lib/i18n';
import { TIMEFRAMES } from '@/lib/names';

import { FieldLayout } from '../FieldLayout';
import { Select } from '../Select';
import { SymbolSelect } from './SymbolSelect';
import { StrategyChecks } from './StrategyChecks';

interface Props {
  market: MarketSettings;
  strategies: string[];
  /** Given during the setup. Later the server knows them. */
  symbols?: string[];
  /** What the evidence says about each strategy. */
  advice?: Partial<Record<string, string>>;
  error?: string;
  onChange: (update: Partial<MarketSettings>) => void;
  onRemove?: () => void;
}

export function MarketCard(props: Props): ReactElement {
  const { market, strategies, symbols, advice, error, onChange, onRemove } = props;
  const name = market.symbol || t('New market');
  return (
    <section aria-label={name} className="grid gap-4 rounded-lg border bg-card p-3">
      <div className="flex items-center justify-between">
        <h2 className="font-semibold">{name}</h2>
        {onRemove && (
          <Button
            variant="ghost"
            size="icon"
            aria-label={t('Remove {name}', { name })}
            onClick={onRemove}
          >
            <Trash2 />
          </Button>
        )}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <FieldLayout label={t('Symbol')} error={error && tx(error)}>
          {(control) => (
            <SymbolSelect
              value={market.symbol}
              symbols={symbols}
              onPick={(symbol) => onChange({ symbol })}
              {...control}
            />
          )}
        </FieldLayout>
        <FieldLayout label={t('Bar length')}>
          {(control) => (
            <Select
              options={TIMEFRAMES}
              value={market.timeframe}
              onPick={(timeframe) => onChange({ timeframe })}
              {...control}
            />
          )}
        </FieldLayout>
      </div>
      <StrategyChecks
        all={strategies}
        chosen={market.strategies}
        advice={advice}
        onChange={(chosen) => onChange({ strategies: chosen })}
      />
    </section>
  );
}
