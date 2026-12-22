/** The chart is drawn on a canvas, so it needs the theme colours as plain values. */
export interface Palette {
  text: string;
  grid: string;
  up: string;
  down: string;
  fast: string;
  slow: string;
  buy: string;
  sell: string;
  level: string;
  /** The fixed order of the theme, for indicators and drawings. */
  series: string[];
}

export function readPalette(): Palette {
  const style = getComputedStyle(document.documentElement);
  const read = (name: string): string => style.getPropertyValue(name).trim();
  return {
    text: read('--muted-foreground'),
    grid: read('--border'),
    up: read('--up'),
    down: read('--down'),
    fast: read('--series-1'),
    slow: read('--series-4'),
    buy: read('--series-1'),
    sell: read('--series-2'),
    level: read('--foreground'),
    series: [4, 5, 3, 2, 7, 1, 6, 8].map((slot) => read(`--series-${slot}`)),
  };
}
