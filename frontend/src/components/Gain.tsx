import { ArrowDownRight, ArrowUpRight } from 'lucide-react';
import type { ReactElement } from 'react';

import { cn } from '@/lib/utils';

interface Props {
  value: number | null | undefined;
  text: string;
  className?: string;
}

/** A gain or loss: the sign and the arrow say it, colour only supports. */
export function Gain({ value, text, className }: Props): ReactElement {
  if (!value) return <span className={className}>{text}</span>;
  const Arrow = value > 0 ? ArrowUpRight : ArrowDownRight;
  const color = value > 0 ? 'text-up' : 'text-down';
  return (
    <span
      className={cn(
        'inline-flex items-center gap-0.5 whitespace-nowrap',
        color,
        className,
      )}
    >
      <Arrow aria-hidden className="size-[1em] shrink-0" strokeWidth={2.5} />
      {text}
    </span>
  );
}
