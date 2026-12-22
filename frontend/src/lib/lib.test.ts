import { describe, expect, it } from 'vitest';

import { toCsv } from './csv';
import { getPath, setPath } from './path';
import { pipSize } from './pip';

describe('csv', () => {
  it('escapes quotes and disarms formulas, but leaves numbers alone', () => {
    expect(toCsv([['=1+1', 'a"b', -5, null]])).toBe(`"'=1+1","a""b",-5,""`);
  });
});

describe('path', () => {
  it('reads and writes nested values without touching the original', () => {
    const before = { risk: { daily: 2, peak: 10 }, mode: 'demo' };
    const after = setPath(before, 'risk.daily', 3);
    expect(getPath(after, 'risk.daily')).toBe(3);
    expect(getPath(after, 'risk.peak')).toBe(10);
    expect(before.risk.daily).toBe(2);
    expect(getPath(before, 'missing.value')).toBeUndefined();
  });
});

describe('pip', () => {
  it('knows five digit pairs, yen pairs and gold', () => {
    expect(pipSize(0.00001)).toBeCloseTo(0.0001);
    expect(pipSize(0.001)).toBeCloseTo(0.01);
    expect(pipSize(0.01)).toBe(0.01);
  });
});
