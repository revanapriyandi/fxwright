import type { ReactElement } from 'react';

import { useMarkets } from '@/api/desk';
import { t } from '@/lib/i18n';
import { cn } from '@/lib/utils';

const USUAL = ['M1', 'M5', 'M15', 'M30', 'H1', 'H4', 'D1', 'W1'];

interface Props {
  value: string;
  onPick: (timeframe: string) => void;
}

/** Length of one bar, from a minute to a week. */
export function Timeframes({ value, onPick }: Props): ReactElement {
  const { data } = useMarkets();
  return (
    <div role="group" aria-label={t('Bar length')} className="flex">
      {(data?.timeframes ?? USUAL).map((frame) => (
        <button
          key={frame}
          type="button"
          aria-pressed={frame === value}
          onClick={() => onPick(frame)}
          className={cn(
            'h-6 rounded-md px-1.5 text-[0.7rem] font-medium text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:h-9 pointer-coarse:px-2.5',
            frame === value && 'bg-primary/15 text-foreground',
          )}
        >
          {frame}
        </button>
      ))}
    </div>
  );
}
