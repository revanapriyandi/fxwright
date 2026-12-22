import { afterEach, beforeEach, expect, test, vi } from 'vitest';

import { takeTurn } from './turns';

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('window', {}); // no requestIdleCallback, as in Safari
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

test('parts are drawn one at a time, in order, and can give up their turn', () => {
  const drawn: string[] = [];
  takeTurn(() => drawn.push('a'));
  const leave = takeTurn(() => drawn.push('b'));
  takeTurn(() => drawn.push('c'));
  expect(drawn).toEqual([]);
  vi.advanceTimersToNextTimer();
  expect(drawn).toEqual(['a']);
  leave();
  vi.advanceTimersToNextTimer();
  expect(drawn).toEqual(['a', 'c']);
  takeTurn(() => drawn.push('d'));
  vi.runAllTimers();
  expect(drawn).toEqual(['a', 'c', 'd']);
});
