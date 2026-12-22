import { motion } from 'motion/react';
import type { ReactElement, ReactNode } from 'react';

import { cn } from '@/lib/utils';

const RADIUS = 44;

interface Props {
  /** Part that has passed, from 0 to 1. */
  progress: number;
  state: 'awake' | 'asleep' | 'halted';
  children: ReactNode;
}

const COLOR = {
  awake: 'text-primary',
  asleep: 'text-muted-foreground',
  halted: 'text-down',
};

/** Fills up until the next decision. */
export const CountdownRing = ({ progress, state, children }: Props): ReactElement => (
  <div className="relative grid size-16 shrink-0 place-items-center">
    <svg viewBox="0 0 100 100" aria-hidden="true" className="absolute inset-0 -rotate-90">
      <circle
        cx="50"
        cy="50"
        r={RADIUS}
        fill="none"
        className="stroke-muted"
        strokeWidth="6"
      />
      <motion.circle
        cx="50"
        cy="50"
        r={RADIUS}
        fill="none"
        stroke="currentColor"
        strokeWidth="6"
        strokeLinecap="round"
        className={cn(COLOR[state])}
        initial={{ pathLength: 0 }}
        animate={{ pathLength: progress }}
        transition={{ duration: 0.8, ease: 'easeOut' }}
      />
    </svg>
    <div className="relative grid justify-items-center text-center">{children}</div>
  </div>
);
