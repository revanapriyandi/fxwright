// The JSON shapes of web/budget.py, web/lab.py and web/strength.py.
export interface LimitWindow {
  /** Its length: 300 for five hours. */
  minutes: number;
  /** Percent. */
  used: number;
  /** When it starts again. 0: the provider does not tell. */
  resets: number;
}

export interface Quota {
  plan: string;
  windows: LimitWindow[];
  /** Money or credits. */
  left: number | null;
  currency: string;
  is_used_up: boolean;
  back: number;
}

export interface AiBudget {
  id: string;
  provider: string;
  name: string;
  account: number;
  model: string;
  light: boolean;
  enabled: boolean;
  /** Where the owner sees or buys more. */
  console: string;
  quota: Quota | null;
  /** Whether this provider tells what is left at all. */
  tells: boolean;
  problem: string;
  resting: boolean;
  until: number;
  kind: '' | 'limit' | 'access' | 'down' | 'request';
  /** Today. */
  answers: number;
  seconds: number | null;
}

export interface AiBudgets {
  connections: AiBudget[];
  /** The id of the one that decides right now. Empty when nobody can. */
  answers: string;
  /** Providers with an account on this computer that is not used. */
  spare: string[];
}

export interface Idea {
  time: number;
  name: string;
  rule: string;
  why: string;
  what: { strategy: string; symbols: string[] } | null;
  passed: boolean;
  is_final: boolean;
  attempt: number | null;
  reasons: string[];
  trades: number;
  before_costs: number;
  after_costs: number;
  confidence: number;
  coin_as_good: number | null;
  can_look_again: boolean;
}

export interface Results {
  trades: number;
  mean_r: number | null;
}

export interface OtherRule {
  pause_hours: number;
  has_gate: boolean;
  earlier: Results;
  /** The latest part, which chose nothing. */
  later: Results;
}

export interface WhatIf {
  named: number;
  needed: number;
  rules: OtherRule[];
  records: (Results & { who: string })[];
  closed_early: { all: Results; noise: Results };
}

export interface Strength {
  time: number;
  pairs: number;
  /** Percent against all others, the strongest of the day first. */
  currencies: { currency: string; day?: number; week?: number; month?: number }[];
  together: { a: string; b: string; together: number }[];
  markets: string[];
}

export interface MarketCost {
  symbol: string;
  /** Whether the owner trades it. */
  mine: boolean;
  tick_size: number;
  spread_now: number | null;
  usual_spread: number;
  bar_range: number;
  /** Parts of the risk, with a stop two usual bars away. */
  cost_r: number | null;
  night_buy_r: number;
  night_sell_r: number;
  cost_money: number;
  smallest_lot: number;
}

export interface MarketHours {
  symbol: string;
  tick_size: number;
  days: number;
  /** In UTC. */
  hours: { hour: number; range: number; spread: number }[];
}

export interface ExportedList {
  columns: string[];
  rows: (string | number | null)[][];
}
