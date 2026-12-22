import type { ReactElement } from 'react';

import { useCandles } from '@/api/desk';
import { useSettings } from '@/api/queries';
import { SizeCalculator } from '@/components/calculator/SizeCalculator';
import { Scroll } from '@/components/desk/Scroll';
import { Loaded } from '@/components/Loaded';
import { activeChart } from '@/components/market/active';
import { useStatus } from '@/components/status';
import { pipSize } from '@/lib/pip';
import { createStore } from '@/lib/store';

/** A stop somebody chose in a chart. */
export const pickedStop = createStore<{ symbol: string; price: number } | null>(null);

const BARS = 15;

/** Lots for the market in the main chart, by the rules of the bot. */
export function SizePanel(): ReactElement {
  const { beat, markets } = useStatus();
  const symbol = activeChart.use().symbol || markets[0].symbol;
  const picked = pickedStop.use();
  const settings = useSettings();
  const candles = useCandles({ symbol, timeframe: 'H1', count: BARS });
  return (
    <Scroll>
      <Loaded query={candles}>
        {({ spec, high, low, close }) => {
          const ranges = high.map((top, i) => top - low[i]);
          const atr = ranges.reduce((sum, range) => sum + range, 0) / ranges.length;
          const price = picked?.symbol === symbol ? picked.price : null;
          const distance = price && Math.abs(close[close.length - 1] - price);
          const stop = distance ? distance / pipSize(spec.tick_size) : null;
          return (
            settings.data && (
              <SizeCalculator
                // A stop picked in the chart starts the calculation again.
                key={`${symbol}-${price}`}
                spec={spec}
                atr={atr}
                stop={stop && Number(stop.toFixed(1))}
                risk={settings.data.values.risk as Record<string, number>}
                equity={beat.equity ?? 1000}
                currency={beat.currency ?? ''}
              />
            )
          );
        }}
      </Loaded>
    </Scroll>
  );
}
