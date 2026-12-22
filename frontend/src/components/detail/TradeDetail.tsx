import { type ReactElement, type ReactNode, useMemo, useState } from 'react';

import { useCandles } from '@/api/desk';
import type { CandleSet } from '@/api/types';
import { TimeChart } from '@/components/charts/TimeChart';
import { Definitions } from '@/components/Definitions';
import { Gain } from '@/components/Gain';
import { Loaded } from '@/components/Loaded';
import { digitsOf } from '@/components/charts/price/options';
import {
  formatFixed,
  formatGain,
  formatMoment,
  formatNumber,
  formatR,
} from '@/lib/format';
import { t } from '@/lib/i18n';
import { sideName, strategyLabel } from '@/lib/names';
import { pipSize } from '@/lib/pip';

/** A trade from the bot's journal or from the account, reduced to what both know. */
export interface AnyTrade {
  symbol: string;
  side: number;
  volume: number;
  price: number | null;
  exitPrice: number | null;
  opened: number;
  closed: number | null;
  pnl: number | null;
  r?: number | null;
  sl?: number | null;
  tp?: number | null;
  costs?: number;
  strategy?: string | null;
  comment?: string;
}

const FRAMES: [seconds: number, frame: string][] = [
  [6 * 3600, 'M5'],
  [24 * 3600, 'M15'],
  [4 * 86_400, 'H1'],
  [30 * 86_400, 'H4'],
];
const BARS = 160;
const HOUR = 3600;

const frameFor = (seconds: number): string =>
  FRAMES.find(([most]) => seconds <= most)?.[1] ?? 'D1';

function duration(seconds: number): string {
  const hours = seconds / HOUR;
  if (hours < 1) return t('{n} minutes', { n: Math.max(Math.round(hours * 60), 1) });
  return hours < 48
    ? t('{n} hours', { n: formatNumber(hours, 1) })
    : t('{n} days', { n: formatNumber(hours / 24, 1) });
}

/** How far the price ran for and against the trade while it was open. */
function extremes({ time, high, low, seconds }: CandleSet, trade: AnyTrade) {
  const { price, side, opened, closed } = trade;
  const inside = time.flatMap((when, i) =>
    when + seconds > opened && when < (closed ?? Infinity) ? [i] : [],
  );
  if (!price || !inside.length) return null;
  const top = Math.max(...inside.map((i) => high[i]));
  const bottom = Math.min(...inside.map((i) => low[i]));
  const [best, worst] =
    side > 0 ? [top - price, price - bottom] : [price - bottom, top - price];
  return { best: Math.max(best, 0), worst: Math.max(worst, 0) };
}

function Course({
  trade,
  candles,
}: {
  trade: AnyTrade;
  candles: CandleSet;
}): ReactElement {
  const digits = digitsOf(candles.spec);
  const rows = useMemo(
    () => candles.time.map((time, i) => ({ time, price: candles.close[i] })),
    [candles],
  );
  const level = (value: number | null | undefined, text: string) =>
    value ? [{ value, text }] : [];
  return (
    <TimeChart
      label={t('Course of the price around this trade')}
      className="h-64"
      rows={rows}
      format={(value) => formatFixed(value, digits)}
      levels={[
        ...level(trade.price, t('Entry')),
        ...level(trade.exitPrice, t('Exit')),
        ...level(trade.sl, t('Stop')),
        ...level(trade.tp, t('Target')),
      ]}
      series={[{ key: 'price', name: t('Price'), color: 'var(--series-1)', area: true }]}
    />
  );
}

type Item = [name: string, value: ReactNode];

/** What the trade was. */
function basics(trade: AnyTrade, write: (price: number | null) => string): Item[] {
  const { side, volume, price, exitPrice, opened, closed, strategy, comment } = trade;
  const items: Item[] = [
    [t('Direction'), `${sideName(side)} ${formatNumber(volume)}`],
    [t('Entry'), `${write(price)}, ${formatMoment(opened)}`],
  ];
  if (closed) {
    items.push([t('Exit'), `${write(exitPrice)}, ${formatMoment(closed)}`]);
    items.push([t('Time in a trade'), duration(closed - opened)]);
  }
  if (strategy) items.push([t('Strategy'), strategyLabel(strategy).name]);
  if (comment) items.push([t('Note'), comment]);
  return items;
}

/** How far the price went for the trade, and against it. */
function timing(trade: AnyTrade, candles: CandleSet) {
  const { side, price, exitPrice } = trade;
  const ran = extremes(candles, trade);
  const moved = price && exitPrice ? side * (exitPrice - price) : null;
  const kept =
    moved !== null && ran && ran.best > 0 ? Math.max(moved / ran.best, 0) : null;
  return { ran, moved, kept };
}

/** What came of it, and how well it was timed. */
function outcome(trade: AnyTrade, candles: CandleSet): Item[] {
  const { pnl, r, costs } = trade;
  const pip = pipSize(candles.spec.tick_size);
  const pips = (distance: number): string =>
    t('{n} pips', { n: formatNumber(distance / pip, 1) });
  const { ran, moved, kept } = timing(trade, candles);
  const rows: (Item | false)[] = [
    pnl !== null && [t('Result'), <Gain key="r" value={pnl} text={formatGain(pnl)} />],
    typeof r === 'number' && [t('In R'), formatR(r)],
    moved !== null && [t('Moved'), pips(moved)],
    Boolean(costs) && [t('Costs'), formatGain(costs)],
    ran !== null && [t('Best moment'), pips(ran.best)],
    ran !== null && [t('Worst moment'), `−${pips(ran.worst)}`],
    kept !== null && [t('Kept of the best moment'), `${formatNumber(kept * 100, 0)}%`],
  ];
  return rows.filter((row) => row !== false);
}

function Facts({
  trade,
  candles,
}: {
  trade: AnyTrade;
  candles: CandleSet;
}): ReactElement {
  const digits = digitsOf(candles.spec);
  const write = (price: number | null): string => formatFixed(price, digits);
  return (
    <div className="grid gap-x-8 sm:grid-cols-2">
      <Definitions items={basics(trade, write)} />
      <Definitions items={outcome(trade, candles)} />
    </div>
  );
}

/** One trade with the prices around it, and what they say about its timing. */
export function TradeDetail({
  trade,
  onlyCourse,
}: {
  trade: AnyTrade;
  onlyCourse?: boolean;
}): ReactElement {
  const [now] = useState(() => Date.now() / 1000);
  const end = trade.closed ?? now;
  const length = end - trade.opened;
  const query = useCandles({
    symbol: trade.symbol,
    timeframe: frameFor(length),
    count: BARS,
    end: trade.closed ? Math.min(end + Math.max(length / 2, HOUR), now) : undefined,
  });
  return (
    <Loaded query={query} size="h-96">
      {(candles) => (
        <div className="grid gap-4">
          <Course trade={trade} candles={candles} />
          {!onlyCourse && <Facts trade={trade} candles={candles} />}
        </div>
      )}
    </Loaded>
  );
}
