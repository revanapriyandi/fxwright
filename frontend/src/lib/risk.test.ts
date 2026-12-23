import { describe, expect, it } from 'vitest';

import { breakEven, simulate } from './risk';

const ODDS = { chance: 0.5, reward: 1, risk: 0.01, trades: 200, limit: 0.1 };

describe('a series of trades', () => {
  it('gives the same picture for the same numbers', () => {
    expect(simulate(ODDS)).toEqual(simulate(ODDS));
  });

  it('goes nowhere when a coin decides, and falls once costs are paid', () => {
    expect(simulate(ODDS).courses[200].usual).toBeGreaterThan(0.95);
    expect(simulate(ODDS).courses[200].usual).toBeLessThan(1.03);
    expect(simulate({ ...ODDS, chance: 0.45 }).courses[200].usual).toBeLessThan(0.85);
  });

  it('reaches the limit more often with more at risk', () => {
    const [low, high] = [0.002, 0.04].map((risk) => simulate({ ...ODDS, risk }).hits);
    expect(low).toBeLessThan(0.1);
    expect(high).toBeGreaterThan(0.9);
  });

  it('knows certain cases exactly', () => {
    const lost = simulate({ ...ODDS, chance: 0, trades: 5, risk: 0.1, limit: 0.3 });
    expect(lost.hits).toBe(1);
    expect(lost.losses).toBe(5);
    expect(lost.courses[5].usual).toBeCloseTo(0.9 ** 5);
    expect(breakEven(1.5)).toBeCloseTo(0.4);
  });
});
