import { motion } from 'motion/react';
import type { ReactElement } from 'react';

import { formatNumber } from '@/lib/format';
import { t } from '@/lib/i18n';
import { cn } from '@/lib/utils';

interface Props {
  position: { sl: number | null; tp: number | null; price: number; now: number };
}

/** Where the price stands between the stop on the left and the target on the right. */
export function PriceTrack({ position }: Props): ReactElement | null {
  const { sl, tp, price, now: latest } = position;
  if (!sl || !tp || !price || !latest) return null;
  const place = (value: number): number =>
    Math.min(Math.max(((value - sl) / (tp - sl)) * 100, 0), 100);
  const [from, now] = [place(price), place(latest)];
  const color = now >= from ? 'bg-up' : 'bg-down';
  return (
    <span
      role="img"
      aria-label={t('The price is at {n} of the way from stop to target', {
        n: `${formatNumber(now, 0)}%`,
      })}
      className="relative block h-1 w-24 rounded-full bg-muted"
    >
      <span
        className={cn('absolute inset-y-0 rounded-full', color)}
        style={{ left: `${Math.min(from, now)}%`, width: `${Math.abs(now - from)}%` }}
      />
      <span
        className="absolute -inset-y-1 w-0.5 bg-muted-foreground"
        style={{ left: `${from}%` }}
      />
      <motion.span
        className={cn('absolute top-1/2 size-2.5 rounded-full ring-2 ring-card', color)}
        initial={false}
        animate={{ left: `${now}%`, x: '-50%', y: '-50%' }}
      />
    </span>
  );
}
