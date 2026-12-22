// The JSON shapes of web/feed.py, web/trading.py and web/alerts.py: the market and the account.
import type { Candles, Spec } from './market';

export type Verdict = 'good' | 'fair' | 'costly' | 'too_big' | 'unknown';

/** What the bot thinks of a market, measured with its own trading rules. */
export interface Rating {
  verdict: Verdict;
  /** The spread in percent of a usual stop. */
  cost: number | null;
  /** Lots a usual trade would have. */
  volume: number | null;
}

export interface Instrument {
  name: string;
  description: string;
  group: string;
  digits: number;
  bid: number;
  ask: number;
  change: number;
  high: number;
  low: number;
  tradable: boolean;
  rating: Rating | null;
}

export interface MarketList {
  timeframes: string[];
  groups: string[];
  /** How many markets match; not all of them have to be in the list. */
  total: number;
  markets: Instrument[];
}

export interface StudyValues {
  id: string;
  /** One list per line of the indicator. */
  values: (number | null)[][];
}

export interface CandleSet extends Candles {
  symbol: string;
  timeframe: string;
  seconds: number;
  spec: Spec;
  volume: number[];
  studies: StudyValues[];
}

export interface IndicatorInfo {
  id: string;
  name: string;
  group: 'trend' | 'oscillators' | 'volumes' | 'bill_williams';
  /** Drawn over the prices instead of below them. */
  on_price: boolean;
  levels: number[];
  params: { name: string; default: number; low: number; high: number }[];
  lines: { name: string; style: 'line' | 'bars' | 'dots'; shift: number }[];
}

export type Owner = 'bot' | 'you' | 'other';

export interface AccountPosition {
  ticket: number;
  symbol: string;
  side: number;
  volume: number;
  price: number;
  now: number;
  sl: number | null;
  tp: number | null;
  profit: number;
  swap: number;
  opened: number;
  owner: Owner;
  comment: string;
}

export interface PendingOrder {
  ticket: number;
  symbol: string;
  kind: string;
  side: number;
  volume: number;
  price: number;
  now: number;
  sl: number | null;
  tp: number | null;
  created: number;
  owner: Owner;
}

export interface AccountInfo {
  is_demo: boolean;
  company: string;
  server: string;
  currency: string;
  leverage: number;
  equity: number;
  balance: number;
  credit: number;
  margin: number;
  margin_free: number;
  margin_level: number;
  margin_call: number;
  margin_stop_out: number;
  is_hedging: boolean;
  can_trade: boolean;
  build: number;
  ping_ms: number;
}

export interface AccountView {
  account: AccountInfo;
  positions: AccountPosition[];
  pending: PendingOrder[];
}

export interface AccountTrade {
  ticket: number;
  symbol: string;
  side: number;
  volume: number;
  price: number;
  exit_price: number;
  opened: number;
  closed: number;
  pnl: number;
  swap: number;
  costs: number;
  owner: Owner;
  comment: string;
}

export interface LedgerEntry {
  ticket: number;
  time: number;
  kind: 'trade' | 'money';
  symbol: string;
  /** Profit of a trade, or a deposit (+) or withdrawal (-). */
  result: number;
  swap: number;
  costs: number;
  comment: string;
}

export interface AccountHistory {
  trades: AccountTrade[];
  /** Everything that changed the balance, newest first. */
  ledger: LedgerEntry[];
}

export interface OrderDraft {
  symbol: string;
  side: 1 | -1;
  volume: number;
  kind: 'market' | 'limit' | 'stop';
  price: number;
  sl: number;
  tp: number;
}

export interface OrderCheck {
  /** Only for orders of the agent: the limit that stops it. */
  refused?: string;
  /** How likely the reason agrees with the chart, according to Jev. */
  reason_fits?: number | null;
  /** Worked out from the stop and the risk rules, for trades of the AI. */
  volume?: number;
  entry: number;
  risk_money: number;
  risk_pct: number;
  reward_money: number | null;
  cap_pct: number;
  above_cap: boolean;
  is_demo: boolean;
  currency: string;
}

export interface Alert {
  id: string;
  symbol: string;
  price: number;
  side: number;
  note: string;
  created: number;
  fired: number | null;
}

export interface JournalLine {
  level: string;
  time: string;
  source: string;
  text: string;
}
