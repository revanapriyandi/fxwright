import { motion } from 'motion/react';
import type { ReactElement } from 'react';

import { cn } from '@/lib/utils';

// Drawn once and for all: a market that rises and falls like any other, not a promise.
const CLOSES = [
  38, 52, 45, 63, 57, 49, 66, 80, 71, 88, 79, 70, 83, 97, 90, 104, 95, 84, 92, 110, 101,
  118, 108, 99, 112, 126, 117, 131,
];
const [WIDTH, HEIGHT, STEP] = [1120, 260, 40];
const y = (value: number): number => HEIGHT - 30 - value * 1.35;
const x = (i: number): number => i * STEP + STEP / 2;

const LINE = CLOSES.map((close, i) => `${i ? 'L' : 'M'}${x(i)} ${y(close)}`).join(' ');
const AREA = `${LINE} L${x(CLOSES.length - 1)} ${HEIGHT} L${x(0)} ${HEIGHT} Z`;

const Candles = (): ReactElement => (
  <>
    {CLOSES.map((close, i) => {
      const open = i ? CLOSES[i - 1] : 30;
      const [top, bottom] = [y(Math.max(open, close)), y(Math.min(open, close))];
      const tone = close >= open ? 'fill-up stroke-up' : 'fill-down stroke-down';
      return (
        <g key={i} className={tone} opacity={0.35}>
          <line x1={x(i)} x2={x(i)} y1={top - 9} y2={bottom + 11} />
          <rect x={x(i) - 6} y={top} width={12} height={bottom - top} rx={2} />
        </g>
      );
    })}
  </>
);

/** A faint market behind a page that would otherwise be empty. Pure decoration. */
export const Backdrop = ({ className }: { className?: string }): ReactElement => (
  <div
    aria-hidden
    className={cn('pointer-events-none absolute inset-0 overflow-hidden', className)}
  >
    <svg
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      preserveAspectRatio="none"
      className="absolute inset-x-0 bottom-0 h-[38%] w-full opacity-40"
    >
      <defs>
        <linearGradient id="backdrop-area" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--primary)" stopOpacity="0.28" />
          <stop offset="1" stopColor="var(--primary)" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={AREA} fill="url(#backdrop-area)" />
      <Candles />
      <motion.path
        d={LINE}
        fill="none"
        stroke="var(--primary)"
        strokeWidth={1.5}
        vectorEffect="non-scaling-stroke"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 2.4, ease: 'easeOut' }}
      />
    </svg>
  </div>
);
