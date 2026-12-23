// The JSON shapes of web/views.py: what the bot is doing now.
export interface JobState {
  running: boolean;
  started: number;
  ended?: number;
  ok?: boolean;
  error?: string;
  result?: unknown;
}

export interface Position {
  tag: string;
  ticket: number | null;
  symbol: string;
  strategy: string;
  side: number;
  volume: number;
  risk_money: number;
  price: number | null;
  opened: number;
  expires: number | null;
  sl: number | null;
  tp: number | null;
  profit: number | null;
}

export type Limit = [used: number, limit: number];
export type LimitName = 'daily_loss' | 'drawdown' | 'trades' | 'losses' | 'positions';

/** One step between the start and the first watchful minute. */
export interface StartStep {
  name: string;
  started: number;
  ended: number | null;
  facts: { symbols?: string[]; bars?: number; passed?: number; tested?: number };
  problem?: string;
}

export interface BotState {
  running: boolean;
  starting: boolean;
  stopping: boolean;
  since: number;
  error: string | null;
  /** Only while it is getting ready. */
  steps?: StartStep[] | null;
}

export interface Heartbeat {
  time?: number;
  equity?: number;
  balance?: number;
  currency?: string;
  ping_ms?: number | null;
  server?: string;
  login?: string;
}

/** One line of the watch list. */
export interface MarketRow {
  symbol: string;
  timeframe: string;
  price: number | null;
  /** Percent against a day ago. */
  change: number | null;
  curve: number[];
  buy: number | null;
  sell: number | null;
  threshold: number | null;
  regime: string | null;
  outcome: string | null;
}

export interface Status {
  bot: BotState;
  now: number;
  mode: 'demo' | 'live';
  practice: boolean;
  beat: Heartbeat;
  suspended: [symbol: string, strategy: string][];
  halted: string | null;
  positions: Position[];
  unresolved: number;
  limits: Record<LimitName, Limit> | null;
  today: { count: number; pnl: number };
  week: { count: number; pnl: number };
  learned: number | null;
  learning: number | null;
  relearn_hours: number;
  weekend: boolean;
  next_decision: number;
  markets: MarketRow[];
}

/** On a server without a browser: the page the owner opens on another device. */
export interface SignInNote {
  url: string;
  /** To enter over there. */
  code: string;
  /** That page gives a code instead, which has to come back. */
  wants_code: boolean;
}

export interface AppState {
  version: string;
  configured: boolean;
  problem: string | null;
  jobs: Record<string, JobState>;
  sign_in: SignInNote | null;
  status: Status | null;
}
