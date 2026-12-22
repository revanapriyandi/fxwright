import type { ReactElement } from 'react';

import type { Quote } from '@/api/live';
import { formatFixed } from '@/lib/format';
import { t } from '@/lib/i18n';
import { cn } from '@/lib/utils';

interface Props {
  side: 1 | -1;
  quote: Quote | undefined;
  digits: number;
  onPick: (side: 1 | -1) => void;
}

/** Sell and buy, each with its live price. */
export const SideButtons = ({ side, quote, digits, onPick }: Props): ReactElement => (
  <div className="grid grid-cols-2 gap-2">
    {([-1, 1] as const).map((one) => (
      <button
        key={one}
        type="button"
        aria-pressed={side === one}
        onClick={() => onPick(one)}
        className={cn(
          'grid justify-items-center rounded-lg border-2 border-transparent bg-muted py-2 text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring',
          side === one && (one > 0 ? 'border-up bg-up/12' : 'border-down bg-down/12'),
        )}
      >
        {one > 0 ? t('Buy') : t('Sell')}
        <b className="text-lg">
          {formatFixed(one > 0 ? quote?.ask : quote?.bid, digits)}
        </b>
      </button>
    ))}
  </div>
);
