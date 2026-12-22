import { motion } from 'motion/react';
import { type ReactElement, useId } from 'react';

import { linePath, type Point, rangeOf } from './scale';

const WIDTH = 120;
const HEIGHT = 36;

interface Props {
  values: number[];
  /** A CSS colour. By default green for a rise and red for a fall. */
  color?: string;
  className?: string;
}

/** The shape of a series without axes. The numbers stand next to it. */
export function Sparkline({ values, color, className }: Props): ReactElement | null {
  const id = useId();
  if (values.length < 2) return null;
  const [low, high] = rangeOf(values);
  const points = values.map((value, i): Point => [
    (i / (values.length - 1)) * WIDTH,
    HEIGHT - ((value - low) / (high - low)) * HEIGHT,
  ]);
  const line = linePath(points);
  const rises = values[values.length - 1] >= values[0];
  return (
    <motion.svg
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      preserveAspectRatio="none"
      aria-hidden="true"
      className={className}
      initial={{ clipPath: 'inset(0 100% 0 0)' }}
      animate={{ clipPath: 'inset(0 0% 0 0)' }}
      transition={{ duration: 0.8, ease: 'easeOut' }}
      style={{ color: color ?? (rises ? 'var(--up)' : 'var(--down)') }}
    >
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="currentColor" stopOpacity="0.28" />
          <stop offset="1" stopColor="currentColor" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={`${line}L${WIDTH} ${HEIGHT}L0 ${HEIGHT}Z`} fill={`url(#${id})`} />
      <path
        d={line}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        vectorEffect="non-scaling-stroke"
      />
    </motion.svg>
  );
}
