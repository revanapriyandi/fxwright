import { useMemo, useState } from 'react';

import { useAccount, useCandles, useIndicators } from '@/api/desk';
import { useOutlook, useTrades } from '@/api/queries';
import { useStatus } from '@/components/status';
import { t } from '@/lib/i18n';

import type { ChartData, ChartSetup, Level, TradeMark } from './types';

const [FIRST_COUNT, MOST_COUNT] = [600, 5000];
const NOTHING: never[] = [];

/** Stops, targets and waiting orders of this market. */
function useLevels(symbol: string): Level[] {
  const { data } = useAccount();
  const { positions } = useStatus();
  return useMemo(() => {
    const open = (data?.positions ?? positions).filter((one) => one.symbol === symbol);
    const orders = (data?.pending ?? []).filter((one) => one.symbol === symbol);
    const all = [
      ...open.map(({ price, sl, tp }) => ({ price, sl, tp, text: t('Entry') })),
      ...orders.map(({ price, sl, tp }) => ({ price, sl, tp, text: t('Order') })),
    ];
    return all.flatMap(({ price, sl, tp, text }): Level[] => [
      ...(price ? [{ price, text, tone: 'entry' as const }] : []),
      ...(sl ? [{ price: sl, text: t('Stop'), tone: 'down' as const }] : []),
      ...(tp ? [{ price: tp, text: t('Target'), tone: 'up' as const }] : []),
    ]);
  }, [data, positions, symbol]);
}

/** Where the bot opened its trades. */
function useMarks(symbol: string): TradeMark[] {
  const { positions } = useStatus();
  const { data: trades = NOTHING } = useTrades();
  return useMemo(
    () => [
      ...trades
        .filter((trade) => trade.symbol === symbol)
        .map(({ created, side }) => ({ time: created, side })),
      ...positions
        .filter((position) => position.symbol === symbol)
        .map(({ opened, side }) => ({ time: opened, side })),
    ],
    [trades, positions, symbol],
  );
}

interface Answer {
  data: ChartData | null;
  error: Error | null;
  /** Load older bars, until there are enough for every screen. */
  more: () => void;
}

export function useChartData({ symbol, timeframe, studies }: ChartSetup): Answer {
  const key = `${symbol}|${timeframe}`;
  const [wish, setWish] = useState({ key, count: FIRST_COUNT });
  const count = wish.key === key ? wish.count : FIRST_COUNT;
  const { data: candles, error } = useCandles({ symbol, timeframe, count, studies });
  const { data: indicators } = useIndicators();
  const { markets } = useStatus();
  const isOfBot = markets.some(
    (one) => one.symbol === symbol && one.timeframe === timeframe,
  );
  const { data: outlook } = useOutlook(symbol, isOfBot);
  const levels = useLevels(symbol);
  const marks = useMarks(symbol);
  const data = useMemo(
    () =>
      candles && indicators
        ? { candles, indicators, levels, marks, outlook: (isOfBot && outlook) || null }
        : null,
    [candles, indicators, levels, marks, outlook, isOfBot],
  );
  return {
    data,
    error,
    more: () => {
      // Only when the last wish has arrived, or scrolling would pile up requests.
      if (candles && candles.time.length >= count && count < MOST_COUNT) {
        setWish({ key, count: Math.min(count * 3, MOST_COUNT) });
      }
    },
  };
}
