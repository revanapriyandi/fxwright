import { describe, expect, it } from 'vitest';

import type { Probe, Settings, Terminal } from '@/api/types';

import { adopt } from './values';

const probe: Probe = {
  equity: 5000,
  currency: 'USD',
  is_demo: true,
  can_trade: true,
  server: 'Broker-Demo',
  login: '••1234',
  symbols: ['EURUSD.m', 'GBPUSD.m'],
  server_offset_hours: 8,
  markets: ['EURUSD.m', 'GBPUSD.m'],
  profile: 'standard',
};
const terminal: Terminal = {
  path: 'C:/MT5/terminal64.exe',
  name: 'MT5',
  running: true,
  server: null,
  login: null,
};
const settings = (configured: boolean): Settings =>
  ({
    configured,
    values: {
      mode: 'demo',
      broker: { type: 'practice', magic: 5 },
      markets: [{ symbol: 'EURUSD', timeframe: 'M15', strategies: ['one'] }],
      risk: { risk_per_trade_pct: 0.5, max_open_positions: 2 },
    },
    strategies: ['one', 'two'],
    profiles: { standard: { risk_per_trade_pct: 1 } },
  }) as unknown as Settings;

describe('settings that follow from the account', () => {
  it('use the names of the broker, its clock and a fitting risk level', () => {
    const first = settings(false);
    const result = adopt(first.values, first, { probe, terminal });
    expect(result.markets.map((market) => market.symbol)).toEqual([
      'EURUSD.m',
      'GBPUSD.m',
    ]);
    expect(result.broker).toEqual({
      type: 'mt5',
      magic: 5,
      terminal_path: terminal.path,
      server_offset_hours: 8,
    });
    expect(result.risk).toEqual({ risk_per_trade_pct: 1, max_open_positions: 2 });
  });

  it('keep the risk that somebody already chose', () => {
    const later = settings(true);
    const result = adopt(later.values, later, { probe, terminal });
    expect(result.risk).toEqual(later.values.risk);
  });
});
