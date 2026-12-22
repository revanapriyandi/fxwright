// How each shape looks. All coordinates are pixels.
import { formatPercent } from '@/lib/format';

import type { Drawing } from './types';

export interface Point {
  x: number;
  y: number;
}

export interface Sheet {
  pen: CanvasRenderingContext2D;
  width: number;
  height: number;
  color: string;
  write: (price: number) => string;
}

const RATIOS = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1];
const FAINT = '26'; // transparency of a filled area, as the end of a hex colour

function line({ pen }: Sheet, a: Point, b: Point): void {
  pen.beginPath();
  pen.moveTo(a.x, a.y);
  pen.lineTo(b.x, b.y);
  pen.stroke();
}

function label({ pen, color }: Sheet, text: string, { x, y }: Point): void {
  if (!text) return;
  pen.fillStyle = color;
  pen.fillText(text, x + 4, y - 4);
}

/** Continue a line to the right edge. */
function onward({ width }: Sheet, a: Point, b: Point): Point {
  if (b.x === a.x) return b;
  const x = b.x > a.x ? width : 0;
  return { x, y: a.y + ((b.y - a.y) / (b.x - a.x)) * (x - a.x) };
}

function channel(sheet: Sheet, [a, b, c]: Point[]): void {
  line(sheet, a, b);
  if (!c || b.x === a.x) return;
  const offset = c.y - (a.y + ((b.y - a.y) / (b.x - a.x)) * (c.x - a.x));
  const [low, high] = [
    { x: a.x, y: a.y + offset },
    { x: b.x, y: b.y + offset },
  ];
  line(sheet, low, high);
  const { pen, color } = sheet;
  pen.fillStyle = color + FAINT;
  pen.beginPath();
  [a, b, high, low].forEach(({ x, y }) => pen.lineTo(x, y));
  pen.fill();
}

function fibonacci(sheet: Sheet, [a, b]: Point[], drawing: Drawing): void {
  const [from, to] = drawing.points;
  const [left, right] = [Math.min(a.x, b.x), sheet.width];
  for (const ratio of RATIOS) {
    const y = b.y + (a.y - b.y) * ratio;
    line(sheet, { x: left, y }, { x: right, y });
    const price = to.price + (from.price - to.price) * ratio;
    label(sheet, `${formatPercent(ratio * 100)}  ${sheet.write(price)}`, { x: left, y });
  }
}

function rectangle({ pen, color }: Sheet, [a, b]: Point[]): void {
  pen.fillStyle = color + FAINT;
  pen.fillRect(a.x, a.y, b.x - a.x, b.y - a.y);
  pen.strokeRect(a.x, a.y, b.x - a.x, b.y - a.y);
}

/** Draws one shape. While it is being made, points can still be missing. */
export function paint(sheet: Sheet, drawing: Drawing, points: Point[]): void {
  const [a, b = a] = points;
  const { pen, width, height, color } = sheet;
  const { shape, text = '' } = drawing;
  pen.strokeStyle = color;
  pen.lineWidth = 1.5;
  pen.font = '11px Geist Variable, system-ui, sans-serif';
  if (shape === 'horizontal') {
    line(sheet, { x: 0, y: a.y }, { x: width, y: a.y });
    label(sheet, text || sheet.write(drawing.points[0].price), { x: 4, y: a.y });
  } else if (shape === 'vertical') {
    line(sheet, { x: a.x, y: 0 }, { x: a.x, y: height });
  } else if (shape === 'trend' || shape === 'ray') {
    line(sheet, a, shape === 'ray' ? onward(sheet, a, b) : b);
    label(sheet, text, b);
  } else if (shape === 'channel') channel(sheet, [a, b, points[2]]);
  else if (shape === 'fibonacci') fibonacci(sheet, [a, b], drawing);
  else if (shape === 'rectangle') rectangle(sheet, [a, b]);
  else label(sheet, text, a);
}
