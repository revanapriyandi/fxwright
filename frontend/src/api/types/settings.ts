import type { AiProvider } from './ai';
import type { MarketChoice } from './setup';

export interface MarketSettings {
  symbol: string;
  timeframe: string;
  strategies: string[];
}

/** The configuration as in config.yaml. Fields are reached by a dotted path. */
export type Values = Record<string, unknown> & { markets: MarketSettings[] };

export interface Settings {
  configured: boolean;
  path: string;
  values: Values;
  /** Secrets never leave the server; only whether each one is set. */
  secrets: Record<string, boolean>;
  strategies: string[];
  profiles: Record<string, Record<string, number>>;
  autostart: boolean | null;
  /** Which optional packages are installed. */
  packages: Record<'mt5' | 'claude', boolean>;
  ai: AiProvider[];
}

export interface Probe {
  equity: number;
  currency: string;
  is_demo: boolean;
  /** False while the terminal or the broker blocks robots. */
  can_trade: boolean;
  server: string;
  login: string;
  symbols: string[];
  /** Settings that fit this account, worked out by autoconfig.py. */
  server_offset_hours: number | null;
  markets: string[];
  profile: string | null;
  /** Every market worth a look, measured for the plan of the AI. */
  choices?: MarketChoice[];
}

/** A MetaTrader 5 terminal on this computer. */
export interface Terminal {
  path: string;
  name: string;
  running: boolean;
  server: string | null;
  login: string | null;
}

export interface Terminals {
  supported: boolean;
  /** Whether the package that talks to MetaTrader 5 is installed. */
  connector: boolean;
  /** FXWright runs on a server, and its screen can be shown here. */
  remote?: boolean;
  terminals: Terminal[];
}

export interface FieldError {
  path: string;
  message: string;
}
