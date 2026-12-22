import type { ReactElement } from 'react';

import { useTrades } from '@/api/queries';
import { Choice } from '@/components/Choice';
import { Select } from '@/components/forms/Select';
import { t } from '@/lib/i18n';
import { strategyLabel } from '@/lib/names';
import { type Period, PERIODS } from '@/lib/periods';

import type { Filter } from './context';

type Option = [value: string, text: string];

interface Props {
  filter: Filter;
  onChange: (filter: Filter) => void;
}

const unique = (values: string[]): string[] => [...new Set(values)].toSorted();

export function Filters({ filter, onChange }: Props): ReactElement {
  const { data: trades = [] } = useTrades();
  const symbols = unique(trades.map((trade) => trade.symbol)).map((id): Option => [
    id,
    id,
  ]);
  const strategies = unique(trades.map((trade) => trade.strategy)).map((id): Option => [
    id,
    strategyLabel(id).name,
  ]);
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Choice
        label={t('Period')}
        options={PERIODS}
        value={String(filter.days) as Period}
        onPick={(days) => onChange({ ...filter, days: Number(days) })}
      />
      <div className="w-36">
        <Select
          aria-label={t('Market')}
          options={[['', t('All markets')], ...symbols]}
          value={filter.symbol}
          onPick={(symbol) => onChange({ ...filter, symbol })}
        />
      </div>
      <div className="w-44">
        <Select
          aria-label={t('Strategy')}
          options={[['', t('All strategies')], ...strategies]}
          value={filter.strategy}
          onPick={(strategy) => onChange({ ...filter, strategy })}
        />
      </div>
    </div>
  );
}
