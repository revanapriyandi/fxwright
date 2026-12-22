import { useTheme } from 'next-themes';
import { type RefObject, useEffect, useRef, useState } from 'react';

import { useQuote } from '@/api/live';

import { readPalette } from './colors';
import { drawings } from './drawings/store';
import { PriceView } from './PriceView';
import type { ChartData, ChartSetup } from './types';

const NONE: never[] = [];

interface Props {
  holder: RefObject<HTMLDivElement | null>;
  setup: ChartSetup;
  data: ChartData;
  onNeedMore: () => void;
}

/** Builds the chart when its make-up changes, and feeds it with everything else. */
export function usePriceView({ holder, setup, data, onNeedMore }: Props) {
  const view = useRef<PriceView | null>(null);
  const latest = useRef({ data, onNeedMore });
  const [hovered, setHovered] = useState<number | null>(null);
  const { resolvedTheme } = useTheme();
  const quote = useQuote(setup.symbol);
  const { [setup.symbol]: drawn = NONE } = drawings.use();
  // Bars that belong to the market shown before must never be drawn into this one.
  const isReady =
    data.candles.symbol === setup.symbol && data.candles.timeframe === setup.timeframe;
  const hasChances = setup.showsBot && data.outlook?.threshold !== undefined;
  const makeUp = JSON.stringify([setup, resolvedTheme, isReady, hasChances]);

  useEffect(() => {
    latest.current = { data, onNeedMore };
  });

  useEffect(() => {
    if (!holder.current || !isReady) return undefined;
    const made = new PriceView(holder.current, setup, latest.current.data, {
      colors: readPalette(),
      events: {
        onHover: setHovered,
        onNeedMore: () => latest.current.onNeedMore(),
      },
    });
    made.fill(latest.current.data);
    view.current = made;
    return () => {
      view.current = null;
      made.destroy();
    };
    // `makeUp` stands for everything that needs a new chart.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [makeUp]);

  useEffect(() => {
    if (data.candles.studies.length === setup.studies.length) view.current?.fill(data);
  }, [data, setup.studies.length]);
  useEffect(() => {
    if (quote) view.current?.tick(quote.bid);
  }, [quote]);
  useEffect(() => {
    view.current?.drawings.setDrawings(drawn);
  }, [drawn, makeUp]);

  const last = data.candles.time.length;
  return { view, hovered: hovered !== null && hovered < last ? hovered : null };
}
