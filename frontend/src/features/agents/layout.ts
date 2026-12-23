// Where the bubbles of a decision go. Support gathers on the left, doubt on the right.
import type { EvidenceNode, NodeSide } from '@/api/types/thought';

export const WIDTH = 760;
export const HEIGHT = 480;
export const CENTER = { x: WIDTH / 2, y: HEIGHT / 2 };
export const CORE = 58;
const [SMALL, USUAL, LARGE] = [30, 42, 62];
const ROOMY = 10; // more bubbles than this get smaller, so that all of them fit
const GAP = 7;
const ROUNDS = 260;

export interface Bubble {
  node: EvidenceNode;
  x: number;
  y: number;
  r: number;
}

/** Measured influence makes the area grow. Without a measurement all are the same size. */
export function radiusOf({ weight }: EvidenceNode): number {
  if (weight === null) return USUAL;
  return Math.sqrt(SMALL ** 2 + weight * (LARGE ** 2 - SMALL ** 2));
}

const HOME: Record<NodeSide, { x: number; y: number }> = {
  for: { x: WIDTH * 0.17, y: HEIGHT * 0.45 },
  against: { x: WIDTH * 0.83, y: HEIGHT * 0.45 },
  neutral: { x: WIDTH * 0.5, y: HEIGHT * 0.9 },
};

/** Pushes two circles apart until they no longer touch. */
function part(a: Bubble, b: { x: number; y: number; r: number }, share: number): void {
  const dx = a.x - b.x || 0.01;
  const dy = a.y - b.y || 0.01;
  const distance = Math.hypot(dx, dy);
  const overlap = a.r + b.r + GAP - distance;
  if (overlap <= 0) return;
  a.x += (dx / distance) * overlap * share;
  a.y += (dy / distance) * overlap * share;
}

const within = (value: number, r: number, most: number): number =>
  Math.min(Math.max(value, r + 2), most - r - 2);

/** The same decision always gives the same picture, so nothing here is random. */
export function arrange(nodes: EvidenceNode[]): Bubble[] {
  const count: Record<NodeSide, number> = { for: 0, against: 0, neutral: 0 };
  const scale = Math.min(Math.sqrt(ROOMY / Math.max(nodes.length, 1)), 1);
  const bubbles = nodes.map((node): Bubble => {
    const home = HOME[node.side];
    const n = count[node.side]++;
    const angle = n * 2.4; // the golden angle spreads them evenly
    const away = 26 * Math.sqrt(n);
    return {
      node,
      r: radiusOf(node) * scale,
      x: home.x + away * Math.cos(angle),
      y: home.y + away * Math.sin(angle) * 0.8,
    };
  });
  for (let round = 0; round < ROUNDS; round++) {
    bubbles.forEach((one, i) => {
      const home = HOME[one.node.side];
      one.x += (home.x - one.x) * 0.02;
      one.y += (home.y - one.y) * 0.02;
      for (const other of bubbles.slice(i + 1)) {
        part(one, other, 0.5);
        part(other, one, 0.5);
      }
      part(one, { ...CENTER, r: CORE + 10 }, 1);
      one.x = within(one.x, one.r, WIDTH);
      one.y = within(one.y, one.r, HEIGHT);
    });
  }
  return bubbles;
}
