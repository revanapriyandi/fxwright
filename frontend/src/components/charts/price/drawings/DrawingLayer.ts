import type {
  IChartApi,
  IPrimitivePaneRenderer,
  IPrimitivePaneView,
  ISeriesApi,
  ISeriesPrimitive,
  Logical,
  MouseEventParams,
  SeriesType,
  Time,
} from 'lightweight-charts';

import type { Palette } from '../colors';
import { paint, type Point } from './paint';
import { type Anchor, type Drawing, POINTS, type Shape } from './types';

const NEAR = 8; // pixels from a line that still count as on it

interface Tool {
  shape: Shape;
  done: (points: Anchor[]) => void;
}

/** Lines and shapes on top of the prices, anchored to a time and a price. */
export class DrawingLayer implements ISeriesPrimitive<Time> {
  private drawings: Drawing[] = [];
  private times: number[] = [];
  private seconds = 60;
  private tool: Tool | null = null;
  private pending: Anchor[] = [];
  private pointer: Anchor | null = null;
  private update: () => void = () => undefined;

  constructor(
    private readonly chart: IChartApi,
    private readonly series: ISeriesApi<SeriesType>,
    private readonly colors: Palette,
  ) {
    series.attachPrimitive(this);
    chart.subscribeClick(this.click);
    chart.subscribeCrosshairMove(this.move);
  }

  attached({ requestUpdate }: { requestUpdate: () => void }): void {
    this.update = requestUpdate;
  }

  destroy(): void {
    this.chart.unsubscribeClick(this.click);
    this.chart.unsubscribeCrosshairMove(this.move);
  }

  setBars(times: number[], seconds: number): void {
    [this.times, this.seconds] = [times, seconds];
  }

  setDrawings(drawings: Drawing[]): void {
    this.drawings = drawings;
    this.update();
  }

  /** The next clicks make this shape. Null returns to the normal pointer. */
  use(tool: Tool | null): void {
    [this.tool, this.pending] = [tool, []];
    this.update();
  }

  private toAnchor({ point, logical }: MouseEventParams): Anchor | null {
    if (!point || logical === undefined) return null;
    const price = this.series.coordinateToPrice(point.y);
    return price === null ? null : { time: this.timeAt(logical), price };
  }

  private click = (event: MouseEventParams): void => {
    const anchor = this.tool && this.toAnchor(event);
    if (!this.tool || !anchor) return;
    this.pending.push(anchor);
    if (this.pending.length < POINTS[this.tool.shape]) return;
    const { done } = this.tool;
    const points = this.pending;
    this.use(null);
    done(points);
  };

  private move = (event: MouseEventParams): void => {
    if (!this.pending.length) return;
    this.pointer = this.toAnchor(event);
    this.update();
  };

  // --- time and pixels: a drawing may lie between two bars, or in the future ---
  private timeAt(logical: number): number {
    const last = this.times.length - 1;
    if (logical > last) return this.times[last] + (logical - last) * this.seconds;
    const i = Math.max(Math.floor(logical), 0);
    const next = this.times[i + 1] ?? this.times[i] + this.seconds;
    return this.times[i] + (logical - i) * (next - this.times[i]);
  }

  private logicalAt(time: number): number {
    const last = this.times.length - 1;
    if (time >= this.times[last]) return last + (time - this.times[last]) / this.seconds;
    let [low, high] = [0, last];
    while (high - low > 1) {
      const middle = (low + high) >> 1;
      if (this.times[middle] <= time) low = middle;
      else high = middle;
    }
    return low + (time - this.times[low]) / (this.times[high] - this.times[low] || 1);
  }

  private toPoint = ({ time, price }: Anchor): Point | null => {
    const x = this.chart.timeScale().logicalToCoordinate(this.logicalAt(time) as Logical);
    const y = this.series.priceToCoordinate(price);
    return x === null || y === null ? null : { x, y };
  };

  /** The drawing under the pointer, for a right click on it. */
  find(x: number, y: number): Drawing | null {
    const isNear = ({ shape, points }: Drawing): boolean => {
      const [a, b] = points.map(this.toPoint);
      if (!a) return false;
      if (shape === 'horizontal') return Math.abs(y - a.y) < NEAR;
      if (shape === 'vertical') return Math.abs(x - a.x) < NEAR;
      if (!b) return Math.hypot(x - a.x, y - a.y) < 3 * NEAR;
      const [left, right] = [Math.min(a.x, b.x) - NEAR, Math.max(a.x, b.x) + NEAR];
      const [top, bottom] = [Math.min(a.y, b.y) - NEAR, Math.max(a.y, b.y) + NEAR];
      return x > left && x < right && y > top && y < bottom;
    };
    return this.drawings.findLast(isNear) ?? null;
  }

  // --- drawing ---
  private unfinished(): Drawing[] {
    if (!this.tool || !this.pending.length || !this.pointer) return [];
    return [{ id: '', shape: this.tool.shape, points: [...this.pending, this.pointer] }];
  }

  private readonly view: IPrimitivePaneView = {
    zOrder: () => 'top',
    renderer: () => ({ draw: (target) => this.drawAll(target) }),
  };

  paneViews(): readonly IPrimitivePaneView[] {
    return [this.view];
  }

  private drawAll(target: Parameters<IPrimitivePaneRenderer['draw']>[0]): void {
    target.useMediaCoordinateSpace(({ context: pen, mediaSize }) => {
      const format = this.series.priceFormatter();
      for (const drawing of [...this.drawings, ...this.unfinished()]) {
        const points = drawing.points.map(this.toPoint);
        if (points.some((point) => point === null)) continue;
        const color = this.colors.series[drawing.byAgent ? 4 : 0];
        const write = (price: number): string => format.format(price);
        paint({ pen, ...mediaSize, color, write }, drawing, points as Point[]);
      }
    });
  }
}
