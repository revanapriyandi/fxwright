import { expect, test } from 'vitest';

import type { EvidenceNode, NodeSide } from '@/api/types/thought';

import { arrange, CENTER, CORE, HEIGHT, radiusOf, WIDTH } from './layout';

const node = (
  id: number,
  side: NodeSide,
  weight: number | null = null,
): EvidenceNode => ({ id: String(id), kind: 'signal', name: `n${id}`, side, weight });

const SIDES: NodeSide[] = ['for', 'against', 'neutral'];
const many = Array.from({ length: 24 }, (_, i) => node(i, SIDES[i % 3]));

test('no bubble covers another one, the middle, or the edge', () => {
  const placed = arrange(many);
  for (const [i, a] of placed.entries()) {
    expect(a.x).toBeGreaterThanOrEqual(a.r);
    expect(a.x).toBeLessThanOrEqual(WIDTH - a.r);
    expect(a.y).toBeGreaterThanOrEqual(a.r);
    expect(a.y).toBeLessThanOrEqual(HEIGHT - a.r);
    expect(Math.hypot(a.x - CENTER.x, a.y - CENTER.y)).toBeGreaterThan(CORE + a.r - 2);
    for (const b of placed.slice(i + 1)) {
      expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(a.r + b.r - 2);
    }
  }
});

test('support is on the left and doubt on the right', () => {
  for (const { node: one, x } of arrange(many)) {
    if (one.side === 'for') expect(x).toBeLessThan(CENTER.x);
    if (one.side === 'against') expect(x).toBeGreaterThan(CENTER.x);
  }
});

test('the area follows the measured influence, and nothing else', () => {
  const [none, half, all] = [0, 0.5, 1].map((weight) => radiusOf(node(1, 'for', weight)));
  expect(half ** 2 - none ** 2).toBeCloseTo(all ** 2 - half ** 2);
  expect(radiusOf(node(1, 'for'))).toBe(radiusOf(node(2, 'against')));
});
