import type { CandleSet, OrderDraft } from '@/api/types';
import { digitsOf } from '@/components/charts/price/options';

import type { TicketStart } from './context';

const REWARD = 1.5;
const BARS = 14;

/** The usual move of one bar. */
function averageRange({ high, low }: CandleSet): number {
  const ranges = high.slice(-BARS).map((top, i) => top - low.slice(-BARS)[i]);
  return ranges.reduce((sum, range) => sum + range, 0) / Math.max(ranges.length, 1);
}

export const roundTo = (value: number, digits: number): number =>
  Number(value.toFixed(digits));

/** A stop at twice the usual move, and a target one and a half times as far. */
export function withStops(
  draft: OrderDraft,
  candles: CandleSet,
  now: number,
): OrderDraft {
  const digits = digitsOf(candles.spec);
  const entry = draft.kind === 'market' ? now : draft.price;
  const distance = Math.max(2 * averageRange(candles), 20 * candles.spec.tick_size);
  return {
    ...draft,
    sl: roundTo(entry - draft.side * distance, digits),
    tp: roundTo(entry + draft.side * distance * REWARD, digits),
  };
}

export function firstDraft(
  start: TicketStart,
  candles: CandleSet,
  now: number,
): OrderDraft {
  const { symbol, side = 1, price } = start;
  // Buying below the price or selling above it waits for the price to come back.
  const isBack = price !== undefined && side * (now - price) > 0;
  const draft: OrderDraft = {
    symbol,
    side,
    volume: candles.spec.volume_min,
    kind: price === undefined ? 'market' : isBack ? 'limit' : 'stop',
    price: price ?? now,
    sl: 0,
    tp: 0,
  };
  return withStops(draft, candles, now);
}
