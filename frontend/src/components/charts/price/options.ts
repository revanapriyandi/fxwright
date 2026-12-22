import {
  AreaSeries,
  BarSeries,
  CandlestickSeries,
  type ChartOptions,
  type DeepPartial,
  type IChartApi,
  type ISeriesApi,
  LineSeries,
  type SeriesType,
} from 'lightweight-charts';

import type { Spec } from '@/api/types';
import { formatDay, formatFixed, formatMoment, formatTime } from '@/lib/format';

import type { Palette } from './colors';
import type { ChartStyle } from './types';

const DAY = 86_400;

export const digitsOf = ({ tick_size }: Spec): number =>
  Math.max(0, Math.round(-Math.log10(tick_size)));

export const chartOptions = (colors: Palette): DeepPartial<ChartOptions> => ({
  autoSize: true,
  layout: {
    background: { color: 'transparent' },
    textColor: colors.text,
    fontFamily: 'Geist Variable, system-ui, sans-serif',
    fontSize: 11,
    panes: { separatorColor: colors.grid, separatorHoverColor: colors.fast },
  },
  grid: { vertLines: { color: colors.grid }, horzLines: { color: colors.grid } },
  crosshair: { mode: 0 },
  rightPriceScale: { borderColor: colors.grid },
  timeScale: {
    borderColor: colors.grid,
    rightOffset: 8,
    tickMarkFormatter: (time: number) =>
      time % DAY === 0 ? formatDay(time) : formatTime(time),
  },
  localization: { timeFormatter: (time: number) => formatMoment(time) },
});

/** The prices themselves. Rising candles are hollow, so direction does not depend on colour. */
export function addPrices(
  chart: IChartApi,
  style: ChartStyle,
  spec: Spec,
  colors: Palette,
): ISeriesApi<SeriesType> {
  const digits = digitsOf(spec);
  const priceFormat = {
    type: 'custom' as const,
    formatter: (price: number) => formatFixed(price, digits),
    minMove: spec.tick_size,
  };
  if (style === 'line') {
    return chart.addSeries(LineSeries, { color: colors.fast, lineWidth: 2, priceFormat });
  }
  if (style === 'area') {
    return chart.addSeries(AreaSeries, {
      lineColor: colors.fast,
      topColor: `${colors.fast}55`,
      bottomColor: `${colors.fast}05`,
      lineWidth: 2,
      priceFormat,
    });
  }
  if (style === 'bars') {
    const { up: upColor, down: downColor } = colors;
    return chart.addSeries(BarSeries, { upColor, downColor, priceFormat });
  }
  return chart.addSeries(CandlestickSeries, {
    upColor: 'transparent',
    borderUpColor: colors.up,
    wickUpColor: colors.up,
    downColor: colors.down,
    borderDownColor: colors.down,
    wickDownColor: colors.down,
    priceFormat,
  });
}
