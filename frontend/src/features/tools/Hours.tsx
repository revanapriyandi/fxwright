import { type ReactElement, useState } from 'react';

import { useHours } from '@/api/lab';
import type { MarketHours } from '@/api/types';
import { BarsChart } from '@/components/charts/BarsChart';
import { Choice } from '@/components/Choice';
import { Scroll } from '@/components/desk/Scroll';
import { Select } from '@/components/forms/Select';
import { Loaded } from '@/components/Loaded';
import { useStatus } from '@/components/status';
import { formatNumber, formatPercent } from '@/lib/format';
import { t } from '@/lib/i18n';
import { pipSize } from '@/lib/pip';

const VIEWS = [
  ['range', t('Movement')],
  ['cost', t('Spread')],
] as const;
type View = (typeof VIEWS)[number][0];
const pad = (hour: number): string => String(hour).padStart(2, '0');

interface HourRow {
  /** On the clock of the reader. */
  hour: number;
  pips: number;
  cost: number;
}

/** The server counts in UTC, people in their own time. */
function toLocal({ hours, tick_size }: MarketHours): HourRow[] {
  const today = new Date();
  return hours
    .map(({ hour, range, spread }) => ({
      hour: new Date(today.setUTCHours(hour, 0, 0, 0)).getHours(),
      pips: range / pipSize(tick_size),
      cost: range > 0 ? (spread / range) * 100 : 0,
    }))
    .sort((a, b) => a.hour - b.hour);
}

function Answer({ rows }: { rows: HourRow[] }): ReactElement {
  const best = [...rows].sort((a, b) => b.pips - a.pips).slice(0, 3);
  const dear = rows.reduce((most, row) => (row.cost > most.cost ? row : most));
  return (
    <p>
      {t(
        'It moves most at {hours}. At {hour} the spread takes {pct} of an hour’s move.',
        {
          hours: best
            .map((row) => pad(row.hour))
            .sort()
            .join(', '),
          hour: pad(dear.hour),
          pct: formatPercent(dear.cost, 0),
        },
      )}
    </p>
  );
}

/** When a market moves, and when trading it is expensive. */
export function Hours(): ReactElement {
  const { markets } = useStatus();
  const [symbol, setSymbol] = useState(markets[0].symbol);
  const [view, setView] = useState<View>('range');
  const query = useHours(symbol);
  return (
    <Scroll>
      <div className="grid gap-3 text-sm">
        <div className="flex flex-wrap items-center gap-2">
          <div className="w-36">
            <Select
              size="sm"
              aria-label={t('Market')}
              options={markets.map((market) => [market.symbol, market.symbol])}
              value={symbol}
              onPick={setSymbol}
            />
          </div>
          <Choice label={t('Show')} options={VIEWS} value={view} onPick={setView} />
        </div>
        <Loaded query={query} size="h-52">
          {(found) => {
            const rows = toLocal(found);
            const isRange = view === 'range';
            return (
              <>
                <BarsChart
                  label={
                    isRange
                      ? t('How far {symbol} moves in each hour', { symbol })
                      : t('What part of the move the spread takes', { symbol })
                  }
                  valueName={isRange ? 'pip' : t('Spread')}
                  rows={rows.map((row) => ({
                    name: pad(row.hour),
                    title: `${pad(row.hour)}.00`,
                    value: isRange ? row.pips : row.cost,
                  }))}
                  format={(value) =>
                    isRange ? formatNumber(value, 1) : formatPercent(value, 0)
                  }
                />
                <Answer rows={rows} />
                <p className="text-xs text-muted-foreground">
                  {t('Your own time, from {n} trading days.', { n: found.days })}
                </p>
              </>
            );
          }}
        </Loaded>
      </div>
    </Scroll>
  );
}
