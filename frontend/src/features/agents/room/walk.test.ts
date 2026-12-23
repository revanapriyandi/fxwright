import { expect, test } from 'vitest';

import { seatsOf, TABLE } from './seats';
import { DOOR, pathOf, SPOTS } from './walk';

const seats = seatsOf([
  { id: 'r', role: 'research' },
  { id: 'd', role: 'decide' },
  { id: 's', role: 'second' },
  { id: 'g', role: 'guard' },
]);

test('nobody walks through the table, there or back', () => {
  for (const seat of seats) {
    for (const spot of [...SPOTS, DOOR]) {
      for (const path of [pathOf(seat, spot, seat), pathOf(spot, seat, seat)]) {
        for (const { x, z } of path.getSpacedPoints(120)) {
          expect((x / TABLE.x) ** 2 + (z / TABLE.z) ** 2).toBeGreaterThan(1.15);
        }
      }
    }
  }
});

test('the way ends exactly at the goal', () => {
  const [seat] = seats;
  const end = pathOf(seat, SPOTS[1], seat).getPointAt(1);
  expect(end.x).toBeCloseTo(SPOTS[1].x);
  expect(end.z).toBeCloseTo(SPOTS[1].z);
});
