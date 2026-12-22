import type { ReactElement } from 'react';

import { useKnownQuote } from '@/api/live';
import { formatFixed, formatPrice } from '@/lib/format';
import { cn } from '@/lib/utils';

interface Props {
  symbol: string;
  /** Shown until the first live price arrives. */
  fallback?: number | null;
  digits?: number;
  side?: 'bid' | 'ask';
  className?: string;
}

/** A price that moves. It takes the colour of its last change. */
export function LivePrice({
  symbol,
  fallback,
  digits,
  side = 'bid',
  className,
}: Props): ReactElement {
  const quote = useKnownQuote(symbol);
  const price = quote?.[side] ?? fallback;
  const color = quote?.move ? (quote.move > 0 ? 'text-up' : 'text-down') : undefined;
  return (
    <span className={cn('transition-colors duration-300', color, className)}>
      {digits === undefined ? formatPrice(price) : formatFixed(price, digits)}
    </span>
  );
}
