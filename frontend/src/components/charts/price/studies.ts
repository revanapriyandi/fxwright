// Indicators: over the prices, or each in a pane of its own below them.
import {
  HistogramSeries,
  type IChartApi,
  type ISeriesApi,
  LineSeries,
  LineStyle,
  type SeriesType,
  type UTCTimestamp,
} from 'lightweight-charts';

import type { CandleSet, IndicatorInfo, StudyValues } from '@/api/types';
import { formatNumber } from '@/lib/format';

import type { Palette } from './colors';

interface Drawn {
  id: string;
  shift: number;
  style: 'line' | 'bars' | 'dots';
  series: ISeriesApi<SeriesType>;
}

export const at = (seconds: number): UTCTimestamp => seconds as UTCTimestamp;

/** Small values such as a MACD of 0.00012 need more digits than an RSI of 54. */
function write(value: number): string {
  const size = Math.abs(value);
  return formatNumber(value, size >= 10 ? 2 : size >= 0.1 ? 4 : 6);
}

export class Studies {
  private drawn: Drawn[] = [];

  constructor(
    private readonly chart: IChartApi,
    private readonly colors: Palette,
  ) {}

  /** Adds the series of an indicator. The values follow with `fill`. */
  add(info: IndicatorInfo, slot: number): void {
    const pane = info.on_price ? 0 : this.chart.panes().length;
    info.lines.forEach((line, i) => {
      const color = this.colors.series[(slot + i) % this.colors.series.length];
      const common = {
        color,
        title: info.on_price ? '' : line.name,
        priceLineVisible: false,
        lastValueVisible: !info.on_price,
        priceFormat: { type: 'custom' as const, formatter: write, minMove: 1e-8 },
      };
      const series =
        line.style === 'bars'
          ? this.chart.addSeries(HistogramSeries, common, pane)
          : this.chart.addSeries(
              LineSeries,
              {
                ...common,
                lineWidth: 1,
                crosshairMarkerVisible: false,
                lineVisible: line.style === 'line',
                pointMarkersVisible: line.style === 'dots',
                pointMarkersRadius: 2,
              },
              pane,
            );
      if (i === 0) this.addLevels(series, info.levels);
      this.drawn.push({ id: info.id, shift: line.shift, style: line.style, series });
    });
  }

  private addLevels(series: ISeriesApi<SeriesType>, levels: number[]): void {
    for (const price of levels) {
      series.createPriceLine({
        price,
        color: this.colors.text,
        lineWidth: 1,
        lineStyle: LineStyle.Dotted,
        axisLabelVisible: false,
        title: '',
      });
    }
  }

  fill({ time, seconds }: CandleSet, studies: StudyValues[]): void {
    const values = studies.flatMap((study) => study.values);
    this.drawn.forEach(({ series, shift, style }, k) => {
      const list = values[k] ?? [];
      const points = list.flatMap((value, i) => {
        const when =
          time[i + shift] ??
          time[time.length - 1] + (i + shift - time.length + 1) * seconds;
        if (value === null || i + shift < 0) return [];
        const color = value >= (list[i - 1] ?? 0) ? this.colors.up : this.colors.down;
        return [{ time: at(when), value, ...(style === 'bars' ? { color } : {}) }];
      });
      series.setData(points);
    });
  }
}
