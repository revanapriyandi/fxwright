import { expect, test } from 'vitest';

import type { StartStep, Status } from '@/api/types';

import { startSteps } from './startup';

const step = (name: string, rest: Partial<StartStep> = {}): StartStep => ({
  name,
  started: 90,
  ended: 95,
  facts: {},
  ...rest,
});

const states = (steps: StartStep[] | null, learned: number | null = null): string[] => {
  const markets = [{ symbol: 'EURUSD' }];
  const status = { bot: { steps }, learned, markets } as unknown as Status;
  return startSteps(status).map(({ state }) => state);
};

test('one step is under way at any moment, also before the first report and in between', () => {
  expect(states(null)).toEqual(['doing', 'waiting', 'waiting', 'waiting', 'waiting']);
  expect(states([step('connect'), step('world', { ended: null })])).toEqual([
    'done',
    'doing',
    'waiting',
    'waiting',
    'waiting',
  ]);
  expect(states([step('connect'), step('world')])[2]).toBe('doing');
});

test('a bot that has learned before promises no long work, and a failure is shown', () => {
  expect(states(null, 50)).toHaveLength(3);
  const failed = step('connect', { ended: null, problem: 'no connection' });
  expect(states([failed], 50)).toEqual(['failed', 'waiting', 'waiting']);
});
