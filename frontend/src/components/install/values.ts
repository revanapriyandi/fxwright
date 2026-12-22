import type { Probe, Settings, Terminal, Values } from '@/api/types';
import { setPath } from '@/lib/path';

const FIRST_PROFILE = 'conservative';

/** Safe choices for somebody who only presses Continue. */
export function firstValues({ configured, values, profiles }: Settings): Values {
  if (configured) return values;
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  const risk = {
    ...(values.risk as object),
    ...profiles[FIRST_PROFILE],
    day_timezone: zone,
  };
  return setPath({ ...values, risk }, 'broker.type', 'practice');
}

/** A connected account and the terminal it was found in. */
export interface Found {
  probe: Probe;
  terminal: Terminal;
}

/** Everything the account itself can tell: terminal, clock, markets and risk level. */
export function adopt(values: Values, settings: Settings, found: Found): Values {
  const { probe, terminal } = found;
  const { server_offset_hours: offset, markets, profile } = probe;
  const broker = {
    ...(values.broker as object),
    type: 'mt5',
    terminal_path: terminal.path,
    ...(offset === null ? {} : { server_offset_hours: offset }),
  };
  const known = values.markets.filter(({ symbol }) => probe.symbols.includes(symbol));
  const proposed = markets.map((symbol) => ({
    symbol,
    timeframe: values.markets[0]?.timeframe ?? 'H1',
    strategies: settings.strategies,
  }));
  return {
    ...values,
    mode: probe.is_demo ? 'demo' : 'live',
    broker,
    // Markets chosen before stay, as long as this broker has them.
    markets: settings.configured && known.length ? known : proposed,
    risk: {
      ...(values.risk as object),
      ...(settings.configured || !profile ? {} : settings.profiles[profile]),
    },
  };
}
