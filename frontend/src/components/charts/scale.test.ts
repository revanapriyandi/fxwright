import { describe, expect, it } from 'vitest';

import { linePath, rangeOf } from './scale';

describe('chart scale', () => {
  it('survives no values and equal values', () => {
    expect(rangeOf([])).toEqual([0, 1]);
    const [low, high] = rangeOf([7, 7]);
    expect(high).toBeGreaterThan(low);
  });

  it('draws one move and then lines', () => {
    expect(
      linePath([
        [0, 1],
        [2, 3],
      ]),
    ).toBe('M0.0 1.0L2.0 3.0');
  });
});
