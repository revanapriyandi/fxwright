import { ArrowDown, ArrowUp, CandlestickChart, CircleHelp } from 'lucide-react';
import { type ReactElement, useState } from 'react';

import type { ArticleEffect } from '@/api/types';
import { Reaction } from '@/components/detail/Reaction';
import { useStatus } from '@/components/status';
import { Button } from '@/components/ui/button';
import { t } from '@/lib/i18n';
import { cn } from '@/lib/utils';

const DIRECTIONS = {
  stronger: { Icon: ArrowUp, text: t('could rise'), color: 'text-up' },
  weaker: { Icon: ArrowDown, text: t('could fall'), color: 'text-down' },
  unclear: {
    Icon: CircleHelp,
    text: t('direction unclear'),
    color: 'text-muted-foreground',
  },
};

interface Props {
  effects: ArticleEffect[];
  time: number;
}

/** Which currencies the article touches, and what their prices did since. */
export function Effects({ effects, time }: Props): ReactElement {
  const { markets } = useStatus();
  const [open, setOpen] = useState('');
  return (
    <div className="grid gap-2">
      <h4 className="text-sm font-semibold">{t('Who it may move')}</h4>
      <ul className="grid gap-2 sm:grid-cols-2">
        {effects.map(({ currency, direction, why }) => {
          const { Icon, text, color } = DIRECTIONS[direction];
          const touched = markets.filter(({ symbol }) => symbol.includes(currency));
          return (
            <li
              key={currency}
              className="grid content-start gap-1.5 rounded-lg border bg-card p-3"
            >
              <p className="flex items-center gap-1.5 text-sm">
                <Icon aria-hidden className={cn('size-4', color)} />
                <b>{currency}</b> <span className={color}>{text}</span>
              </p>
              <p className="text-xs text-muted-foreground">{why}</p>
              <div className="flex flex-wrap gap-1">
                {touched.map(({ symbol }) => (
                  <Button
                    key={symbol}
                    size="xs"
                    variant="outline"
                    aria-expanded={open === symbol}
                    onClick={() => setOpen(open === symbol ? '' : symbol)}
                  >
                    <CandlestickChart /> {t('{name} since then', { name: symbol })}
                  </Button>
                ))}
              </div>
            </li>
          );
        })}
      </ul>
      {open && <Reaction symbol={open} time={time} />}
    </div>
  );
}
