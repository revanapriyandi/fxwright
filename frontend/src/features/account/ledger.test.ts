import { expect, test } from 'vitest';

import type { LedgerEntry } from '@/api/types';

import { steps, sumUp } from './ledger';

const entry = (time: number, more: Partial<LedgerEntry>): LedgerEntry => ({
  ticket: time,
  time,
  kind: 'trade',
  symbol: 'EURUSD',
  result: 0,
  swap: 0,
  costs: 0,
  comment: '',
  ...more,
});

const LEDGER = [
  entry(400, { kind: 'money', result: -100 }),
  entry(300, { result: 8, swap: -1, costs: -0.5 }),
  entry(200, { costs: -0.5 }),
  entry(100, { kind: 'money', result: 500 }),
];

test('start plus every change is the balance of today', () => {
  const { start, ...changes } = sumUp(LEDGER, 1406);
  expect(start).toBeCloseTo(1000);
  expect(changes).toEqual({
    deposits: 500,
    withdrawals: -100,
    result: 8,
    swap: -1,
    costs: -1,
  });
});

test('the curve begins at the start, ends today and moves only at an entry', () => {
  const curve = steps(LEDGER, 1406, 500);
  expect(curve[0]).toEqual({ time: 99, balance: 1000 });
  expect(curve.at(-1)).toEqual({ time: 500, balance: 1406 });
  expect(curve.map(({ time }) => time)).toEqual(
    curve.map(({ time }) => time).sort((a, b) => a - b),
  );
  expect(steps([], 50, 500)).toEqual([{ time: 500, balance: 50 }]);
});
