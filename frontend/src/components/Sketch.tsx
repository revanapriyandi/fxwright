import type { ReactElement } from 'react';

import { cn } from '@/lib/utils';

const BARS = [
  [14, 30, 20],
  [34, 20, 26],
  [54, 34, 16],
  [74, 14, 24],
  [94, 24, 30],
  [114, 8, 22],
];

/** A few pale candles behind the icon of an empty panel. */
export const Sketch = ({ className }: { className?: string }): ReactElement => (
  <svg viewBox="0 0 132 64" aria-hidden className={cn('w-40 opacity-25', className)}>
    <path d="M4 58h124" className="stroke-border" strokeDasharray="3 4" />
    {BARS.map(([left, top, height], i) => (
      <g
        key={left}
        className={i % 3 === 2 ? 'fill-down stroke-down' : 'fill-up stroke-up'}
      >
        <line x1={left + 4} x2={left + 4} y1={top - 5} y2={top + height + 6} />
        <rect x={left} y={top} width={8} height={height} rx={1.5} />
      </g>
    ))}
  </svg>
);
