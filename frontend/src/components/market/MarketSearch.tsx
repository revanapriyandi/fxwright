import { type ReactElement, useState } from 'react';

import { useMarkets } from '@/api/desk';
import { useWatch } from '@/api/live';
import type { Instrument } from '@/api/types';
import { Gain } from '@/components/Gain';
import { MarkSign } from '@/components/table/MarkSign';
import {
  Command,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
import { formatChange } from '@/lib/format';
import { t } from '@/lib/i18n';
import { useDebounced } from '@/lib/useDebounced';

import { LivePrice } from './LivePrice';
import { markOf } from './verdicts';

const SHOWN = 40;
const NONE: Instrument[] = [];

function Line({ market }: { market: Instrument }): ReactElement {
  const { name, description, bid, digits, change, rating } = market;
  const mark = markOf(rating);
  return (
    <span className="grid flex-1 grid-cols-[6rem_minmax(0,1fr)_auto_3.5rem] items-center gap-2 text-xs">
      <b className="font-medium">
        {mark && <MarkSign mark={mark} />}
        {name}
      </b>
      <span className="truncate text-muted-foreground">{description}</span>
      <LivePrice symbol={name} fallback={bid} digits={digits} />
      <Gain value={change} text={formatChange(change)} className="justify-self-end" />
    </span>
  );
}

interface Props {
  chosen: string;
  /** Offered before anything is typed, such as the markets of the bot. */
  first?: string[];
  /** Above those first ones. */
  heading?: string;
  onPick: (symbol: string) => void;
}

/** The markets that fit what was typed; the favourites come first while nothing is typed. */
function useSearch(first: string[] | undefined, search: string) {
  const mine = useMarkets({ names: first }, Boolean(first?.length) && !search);
  const found = useMarkets({ search, limit: SHOWN });
  const favourites = (!search && first?.length && mine.data?.markets) || NONE;
  const others = (found.data?.markets ?? NONE).filter(
    ({ name }) => !favourites.some((one) => one.name === name),
  );
  useWatch([...favourites, ...others].map(({ name }) => name));
  return { favourites, others, total: found.data?.total };
}

const countOf = (total: number): string =>
  total > SHOWN
    ? t('{n} markets, type to narrow them down', { n: total })
    : t('{n} markets', { n: total });

/** A list to search in. The server does the searching, over everything the broker offers. */
export function MarketSearch({ chosen, first, heading, onPick }: Props): ReactElement {
  const [text, setText] = useState('');
  const { favourites, others, total } = useSearch(first, useDebounced(text));
  const lines = (list: Instrument[]): ReactElement[] =>
    list.map((market) => (
      <CommandItem
        key={market.name}
        value={market.name}
        data-checked={market.name === chosen}
        onSelect={() => onPick(market.name)}
      >
        <Line market={market} />
      </CommandItem>
    ));
  return (
    <Command shouldFilter={false}>
      <CommandInput
        placeholder={t('Search every market of your broker')}
        value={text}
        onValueChange={setText}
      />
      <CommandList className="max-h-96">
        {favourites.length > 0 && (
          <CommandGroup heading={heading ?? t('Markets of the AI')}>
            {lines(favourites)}
          </CommandGroup>
        )}
        {others.length > 0 && (
          <CommandGroup heading={countOf(total ?? 0)}>{lines(others)}</CommandGroup>
        )}
        {total === 0 && (
          <p className="p-4 text-center text-sm text-muted-foreground">
            {t('Nothing found')}
          </p>
        )}
      </CommandList>
    </Command>
  );
}
