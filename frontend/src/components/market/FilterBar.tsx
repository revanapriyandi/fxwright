import { CircleCheck } from 'lucide-react';
import type { ReactElement } from 'react';

import { PanelBar } from '@/components/desk/PanelBar';
import { Select } from '@/components/forms/Select';
import { TextInput } from '@/components/forms/TextInput';
import { Button } from '@/components/ui/button';
import { t } from '@/lib/i18n';

import type { MarketFilter } from './useMarketFilter';

interface Props {
  filter: MarketFilter;
  groups: string[];
  count: number;
  onChange: (filter: MarketFilter) => void;
}

export const FilterBar = ({ filter, groups, count, onChange }: Props): ReactElement => (
  <PanelBar>
    <span className="w-40">
      <TextInput
        type="search"
        className="h-7 text-xs"
        aria-label={t('Search every market of your broker')}
        placeholder={t('Search')}
        value={filter.search}
        onChange={(event) => onChange({ ...filter, search: event.target.value })}
      />
    </span>
    <span className="w-40">
      <Select
        size="sm"
        aria-label={t('Group')}
        options={[['', t('All groups')], ...groups.map((g): [string, string] => [g, g])]}
        value={filter.group}
        onPick={(group) => onChange({ ...filter, group })}
      />
    </span>
    <Button
      variant={filter.good ? 'default' : 'outline'}
      size="xs"
      aria-pressed={filter.good}
      onClick={() => onChange({ ...filter, good: !filter.good })}
    >
      <CircleCheck /> {t('Suits your account')}
    </Button>
    <span className="ml-auto text-muted-foreground">
      {t('{n} markets', { n: count })}
    </span>
  </PanelBar>
);
