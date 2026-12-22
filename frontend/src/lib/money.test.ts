import { describe, expect, it } from 'vitest';

import { formatGain, formatMoney, setAccountCurrency } from './money';

const plain = (text: string): string => text.replace(/\s/g, ' ');

describe('money', () => {
  it('always shows the currency, thousands apart', () => {
    expect(formatMoney(4866.63, 'USD')).toBe('$4,866.63');
    expect(formatMoney(4866.63, 'AUD')).toBe('A$4,866.63');
    expect(plain(formatMoney(12500000, 'IDR'))).toBe('IDR 12,500,000');
    expect(formatMoney(1234.5, 'USC1')).toBe('1,234.50 USC1');
    expect(formatMoney(null, 'USD')).toBe('–');
  });

  it('shows results with their sign, in the currency of the account', () => {
    setAccountCurrency('EUR');
    expect(formatGain(12)).toBe('+€12.00');
    expect(formatGain(-3.5)).toBe('-€3.50');
    expect(formatGain(0)).toBe('€0.00');
    setAccountCurrency('');
    expect(formatGain(12)).toBe('+12.00');
  });
});
