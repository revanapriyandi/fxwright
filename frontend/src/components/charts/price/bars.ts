import type { LogicalRange } from 'lightweight-charts';

import type { CandleSet } from '@/api/types';

export interface Bar {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
}

export const toBars = ({ time, open, high, low, close }: CandleSet): Bar[] =>
  time.map((when, i) => ({
    time: when,
    open: open[i],
    high: high[i],
    low: low[i],
    close: close[i],
  }));

/** The same part of the chart after older bars were put in front. */
export const shifted = ({ from, to }: LogicalRange, by: number) => ({
  from: from + by,
  to: to + by,
});
