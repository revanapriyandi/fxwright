import { ChevronDown } from 'lucide-react';
import { type ReactElement, useState } from 'react';

import { MarketSearch } from '@/components/market/MarketSearch';
import { Button } from '@/components/ui/button';
import {
  Command,
  CommandEmpty,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { t } from '@/lib/i18n';

import type { ControlProps } from '../types';

interface Props extends ControlProps {
  value: string;
  /** During the setup the server has no broker yet, so the names are given. */
  symbols?: string[];
  onPick: (symbol: string) => void;
}

const Given = ({
  symbols,
  onPick,
}: {
  symbols: string[];
  onPick: (symbol: string) => void;
}): ReactElement => (
  <Command>
    <CommandInput placeholder={t('Search')} />
    <CommandList>
      <CommandEmpty>{t('Nothing found')}</CommandEmpty>
      {symbols.map((symbol) => (
        <CommandItem key={symbol} value={symbol} onSelect={() => onPick(symbol)}>
          {symbol}
        </CommandItem>
      ))}
    </CommandList>
  </Command>
);

/** Choose a market from a list with a search, instead of typing its exact name. */
export function SymbolSelect({
  value,
  symbols,
  onPick,
  ...control
}: Props): ReactElement {
  const [open, setOpen] = useState(false);
  const pick = (symbol: string): void => {
    setOpen(false);
    onPick(symbol);
  };
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          aria-expanded={open}
          id={control.id}
          aria-describedby={control['aria-describedby']}
          aria-invalid={control['aria-invalid']}
          className="w-full justify-between font-normal"
        >
          {value || t('Choose a market')}
          <ChevronDown aria-hidden className="text-muted-foreground" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-[min(30rem,92vw)] p-0">
        {symbols ? (
          <Given symbols={symbols} onPick={pick} />
        ) : (
          <MarketSearch chosen={value} onPick={pick} />
        )}
      </PopoverContent>
    </Popover>
  );
}
