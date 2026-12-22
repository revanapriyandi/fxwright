import type { ReactElement } from 'react';

import type { Candles } from '@/api/types';
import { formatMoment, formatPrice } from '@/lib/format';
import { t } from '@/lib/i18n';
import { cn } from '@/lib/utils';

interface Props {
  data: Candles;
  /** The bar under the pointer. Without one the latest bar is described. */
  index: number | null;
}

/** Opening, high, low and closing price of one bar, as in every trading platform. */
export function Readout({ data, index }: Props): ReactElement {
  const i = index ?? data.time.length - 1;
  const items: [string, number][] = [
    [t('O'), data.open[i]],
    [t('H'), data.high[i]],
    [t('L'), data.low[i]],
    [t('C'), data.close[i]],
  ];
  const color = data.close[i] >= data.open[i] ? 'text-up' : 'text-down';
  return (
    <p className="flex gap-x-3 text-[0.7rem] text-muted-foreground">
      <span>{formatMoment(data.time[i])}</span>
      {items.map(([name, price]) => (
        <span key={name}>
          {name} <span className={cn(color)}>{formatPrice(price)}</span>
        </span>
      ))}
    </p>
  );
}
