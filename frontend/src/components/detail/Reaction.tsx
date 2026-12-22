import type { ReactElement } from 'react';

import { useCandles } from '@/api/desk';
import { digitsOf } from '@/components/charts/price/options';
import { TimeChart } from '@/components/charts/TimeChart';
import { Loaded } from '@/components/Loaded';
import { formatFixed } from '@/lib/format';
import { t } from '@/lib/i18n';

const AROUND = 3 * 3600;

/** How a market took something that happened at one moment. */
export function Reaction({
  symbol,
  time,
}: {
  symbol: string;
  time: number;
}): ReactElement {
  const candles = useCandles({ symbol, timeframe: 'M5', count: 72, end: time + AROUND });
  return (
    <Loaded query={candles} size="h-52">
      {(data) => (
        <TimeChart
          label={t('{name} around that moment', { name: symbol })}
          className="h-52"
          rows={data.time.map((when, i) => ({ time: when, price: data.close[i] }))}
          format={(value) => formatFixed(value, digitsOf(data.spec))}
          series={[{ key: 'price', name: symbol, color: 'var(--series-1)', area: true }]}
        />
      )}
    </Loaded>
  );
}
