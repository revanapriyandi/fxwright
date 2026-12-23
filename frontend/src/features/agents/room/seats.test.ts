import { expect, test } from 'vitest';

import type { WorkerRole } from '@/api/types/team';

import { seatsOf, TABLE } from './seats';

const team = (seconds: number): { id: string; role: WorkerRole }[] => [
  { id: 'research', role: 'research' },
  { id: 'decide', role: 'decide' },
  ...Array.from({ length: seconds }, (_, i) => ({
    id: `s${i}`,
    role: 'second' as const,
  })),
  { id: 'guard', role: 'guard' },
  { id: 'execute', role: 'execute' },
  { id: 'owner', role: 'owner' },
];

test.each([0, 1, 2, 6])('everybody has room with %i second opinions', (seconds) => {
  const seats = seatsOf(team(seconds));
  expect(seats).toHaveLength(seconds + 5);
  for (const [i, a] of seats.entries()) {
    expect((a.x / TABLE.x) ** 2 + (a.z / TABLE.z) ** 2).toBeGreaterThan(1.3);
    for (const b of seats.slice(i + 1)) {
      expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(0.95);
    }
  }
});

test('the decision is made at the head of the table', () => {
  const seat = seatsOf(team(3)).find(({ role }) => role === 'decide');
  expect(seat?.x).toBeCloseTo(0);
  expect(seat?.turn).toBeCloseTo(0);
});
