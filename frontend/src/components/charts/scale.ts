// Ranges and SVG paths for the small hand-drawn charts.
export type Point = [x: number, y: number];
export type Range = [min: number, max: number];

const MARGIN = 0.08;

/** The range of the values with some room, so that it is never empty. */
export function rangeOf(values: number[]): Range {
  const low = values.reduce((a, b) => Math.min(a, b), Infinity);
  const high = values.reduce((a, b) => Math.max(a, b), -Infinity);
  if (low > high) return [0, 1];
  const room = (high - low || Math.abs(high) || 1) * MARGIN;
  return [low - room, high + room];
}

export const linePath = (points: Point[]): string =>
  points.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('');
