// One chart on a canvas. It is built once and then fed, so prices move without a flicker.
import {
  createChart,
  createSeriesMarkers,
  type IChartApi,
  type IPriceLine,
  type ISeriesApi,
  type ISeriesMarkersPluginApi,
  LineStyle,
  type SeriesType,
  type Time,
} from 'lightweight-charts';

import type { IndicatorInfo } from '@/api/types';

import { type Bar, shifted, toBars } from './bars';
import { Chances } from './chances';
import type { Palette } from './colors';
import { DrawingLayer } from './drawings/DrawingLayer';
import { addPrices, chartOptions } from './options';
import { at, Studies } from './studies';
import type { ChartData, ChartSetup, Level, TradeMark } from './types';

const FIRST_VIEW = 140;
const NEAR_THE_START = 15;

export interface Events {
  onHover: (index: number | null) => void;
  onNeedMore: () => void;
}

export class PriceView {
  readonly chart: IChartApi;
  readonly drawings: DrawingLayer;
  private readonly prices: ISeriesApi<SeriesType>;
  private readonly studies: Studies;
  private readonly markers: ISeriesMarkersPluginApi<Time>;
  private readonly chances: Chances | null;
  private readonly colors: Palette;
  private levels: IPriceLine[] = [];
  private bars: Bar[] = [];
  private seconds = 60;

  constructor(
    el: HTMLElement,
    private readonly setup: ChartSetup,
    { candles, indicators, outlook }: ChartData,
    { colors, events }: { colors: Palette; events: Events },
  ) {
    this.colors = colors;
    this.chart = createChart(el, chartOptions(colors));
    this.prices = addPrices(this.chart, setup.style, candles.spec, colors);
    this.studies = new Studies(this.chart, colors);
    this.known(indicators).forEach((info, i) => this.studies.add(info, i * 2));
    this.markers = createSeriesMarkers(this.prices, []);
    const hasChances = setup.showsBot && outlook?.threshold !== undefined;
    this.chances = hasChances
      ? new Chances(this.chart, colors, outlook.threshold ?? 0)
      : null;
    // Shares instead of pixels, so a small panel still shows the prices.
    this.chart.panes().forEach((pane, i) => pane.setStretchFactor(i ? 1 : 4));
    this.drawings = new DrawingLayer(this.chart, this.prices, colors);
    this.chart.subscribeCrosshairMove(({ logical }) => {
      const isBar = logical !== undefined && logical >= 0 && logical < this.bars.length;
      events.onHover(isBar ? Math.round(logical) : null);
    });
    this.chart.timeScale().subscribeVisibleLogicalRangeChange((range) => {
      if (range && this.bars.length && range.from < NEAR_THE_START) events.onNeedMore();
    });
  }

  private known(indicators: IndicatorInfo[]): IndicatorInfo[] {
    return this.setup.studies.flatMap(({ id }) =>
      indicators.filter((one) => one.id === id),
    );
  }

  /** New bars from the server. The part the reader looks at stays in place. */
  fill({ candles, levels, marks, outlook }: ChartData): void {
    const scale = this.chart.timeScale();
    const range = scale.getVisibleLogicalRange();
    const [first] = this.bars;
    const bars = toBars(candles);
    const added = first ? bars.findIndex(({ time }) => time === first.time) : -1;
    this.bars = bars;
    this.seconds = candles.seconds;
    this.prices.setData(bars.map((bar) => this.point(bar)));
    this.studies.fill(candles, candles.studies);
    if (outlook) this.chances?.fill(outlook);
    this.drawings.setBars(
      bars.map(({ time }) => time),
      candles.seconds,
    );
    this.showLevels(this.setup.showsBot ? levels : []);
    this.markers.setMarkers(this.setup.showsBot ? this.toMarkers(marks) : []);
    if (!first || !range) this.showNewest();
    else if (added > 0) scale.setVisibleLogicalRange(shifted(range, added));
  }

  /** A new price moves the last bar, or begins the next one. */
  tick(price: number): void {
    const last = this.bars[this.bars.length - 1] as Bar | undefined;
    if (!last) return;
    const next = last.time + this.seconds;
    const isNew = Date.now() / 1000 >= next;
    const bar: Bar = isNew
      ? { time: next, open: price, high: price, low: price, close: price }
      : {
          ...last,
          high: Math.max(last.high, price),
          low: Math.min(last.low, price),
          close: price,
        };
    if (isNew) this.bars.push(bar);
    else this.bars[this.bars.length - 1] = bar;
    this.prices.update(this.point(bar));
  }

  private point({ time, open, high, low, close }: Bar) {
    const isLine = this.setup.style === 'line' || this.setup.style === 'area';
    return isLine
      ? { time: at(time), value: close }
      : { time: at(time), open, high, low, close };
  }

  private showLevels(levels: Level[]): void {
    this.levels.forEach((line) => this.prices.removePriceLine(line));
    const { up, down, level } = this.colors;
    this.levels = levels.map(({ price, text, tone }) =>
      this.prices.createPriceLine({
        price,
        title: text,
        color: { up, down, entry: level }[tone],
        lineWidth: 1,
        lineStyle: LineStyle.Dashed,
      }),
    );
  }

  private toMarkers(marks: TradeMark[]) {
    const [first] = this.bars;
    return marks
      .filter((mark) => mark.time >= first.time)
      .toSorted((a, b) => a.time - b.time)
      .map(({ time, side }) => ({
        time: at(
          Math.floor((time - first.time) / this.seconds) * this.seconds + first.time,
        ),
        position: side > 0 ? ('belowBar' as const) : ('aboveBar' as const),
        shape: side > 0 ? ('arrowUp' as const) : ('arrowDown' as const),
        color: side > 0 ? this.colors.up : this.colors.down,
      }));
  }

  // --- controls ---
  priceAt = (y: number): number | null => this.prices.coordinateToPrice(y);

  /** Above 1 shows more bars, below 1 fewer. */
  zoom(factor: number): void {
    const range = this.chart.timeScale().getVisibleLogicalRange();
    if (range) this.show(range.to - (range.to - range.from) * factor, range.to);
  }

  showNewest(): void {
    this.show(this.bars.length - FIRST_VIEW, this.bars.length + 6);
  }

  showAll(): void {
    this.chart.timeScale().fitContent();
  }

  private show(from: number, to: number): void {
    this.chart.timeScale().setVisibleLogicalRange({ from, to });
  }

  picture(background: string): string {
    const canvas = this.chart.takeScreenshot(true);
    const sheet = document.createElement('canvas');
    [sheet.width, sheet.height] = [canvas.width, canvas.height];
    const pen = sheet.getContext('2d');
    if (pen) {
      pen.fillStyle = background;
      pen.fillRect(0, 0, sheet.width, sheet.height);
      pen.drawImage(canvas, 0, 0);
    }
    return sheet.toDataURL('image/png');
  }

  destroy(): void {
    this.drawings.destroy();
    this.chart.remove();
  }
}
