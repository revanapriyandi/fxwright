import { Bot, ChevronDown } from 'lucide-react';
import { type ReactElement, useState } from 'react';

import { useStatus } from '@/components/status';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { t } from '@/lib/i18n';

import { MarketSearch } from './MarketSearch';

interface Props {
  symbol: string;
  onPick: (symbol: string) => void;
}

/** The name of the chosen market. A press opens the search over all markets. */
export function MarketPicker({ symbol, onPick }: Props): ReactElement {
  const [open, setOpen] = useState(false);
  const { markets } = useStatus();
  const mine = markets.map((market) => market.symbol);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="sm" className="shrink-0 gap-1.5 px-1.5">
          <b className="text-sm">{symbol}</b>
          {mine.includes(symbol) && <Bot aria-label={t('The AI trades this market')} />}
          <span className="sr-only">{t('Choose another market')}</span>
          <ChevronDown aria-hidden />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-[min(30rem,92vw)] p-0">
        <MarketSearch
          chosen={symbol}
          first={mine}
          onPick={(next) => {
            setOpen(false);
            onPick(next);
          }}
        />
      </PopoverContent>
    </Popover>
  );
}
