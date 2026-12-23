import { Check } from 'lucide-react';
import type { ReactElement } from 'react';

import { Logo } from '@/components/Logo';
import { cn } from '@/lib/utils';

import { AiLogo } from './AiLogo';

export type WireState = 'open' | 'joining' | 'closed';

const LINE = {
  open: 'border-dashed border-muted-foreground/40',
  joining: 'animate-pulse border-dashed border-primary motion-reduce:animate-none',
  closed: 'border-solid border-primary',
};

/** FXWright on one end, the AI on the other: the line between them closes once it can answer. */
export const Wire = ({ id, state }: { id: string; state: WireState }): ReactElement => (
  <span aria-hidden className="flex shrink-0 items-center">
    <span className="grid size-11 place-items-center rounded-lg border bg-background">
      <Logo className="size-6" />
    </span>
    <span className={cn('relative w-10 border-t-2 sm:w-16', LINE[state])}>
      {state === 'closed' && (
        <span className="absolute top-1/2 left-1/2 grid size-5 -translate-1/2 place-items-center rounded-full bg-primary text-primary-foreground">
          <Check className="size-3" strokeWidth={3.5} />
        </span>
      )}
    </span>
    <span
      className={cn(
        'grid size-11 place-items-center rounded-lg border bg-background transition-colors',
        state === 'closed' && 'border-primary',
      )}
    >
      <AiLogo id={id} className="size-6" />
    </span>
  </span>
);
