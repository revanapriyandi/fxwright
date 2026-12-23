// Trades, decisions and the evidence behind the strategies.
export interface Trade {
  tag: string;
  symbol: string;
  strategy: string;
  side: number;
  volume: number;
  risk_money: number;
  price: number | null;
  created: number;
  closed: number;
  pnl: number;
  r: number | null;
  ticket: number | null;
  sl: number | null;
  tp: number | null;
  exit_price: number | null;
}

export interface Decision {
  time: number;
  symbol: string;
  outcome: string;
  reasons: string[];
}

export type GateName =
  'trades' | 'profit_factor' | 'stressed_mean_r' | 'confidence' | 'loss_probability';

export interface Gate {
  id: GateName;
  value: number | null;
  need: number;
  ok: boolean;
}

export interface Model {
  symbol: string;
  strategy: string;
  timeframe: string;
  params: Record<string, number>;
  qualified: boolean;
  created: number;
  gate: Gate[];
  /** The last two are missing until a model of an older version has learned again. */
  stats: { mean_r: number; random_mean_r?: number; random_as_good?: number };
  curve: [time: number, total: number][];
  importance: Record<string, number>;
}

export interface Picture {
  name: string;
  url: string;
  time: number;
}

export interface Backtest {
  start_balance: number;
  end_equity: number;
  trades: number;
  win_rate: number;
  profit_factor: number | null;
  max_drawdown: number;
  halted: string | null;
  curve: [time: number, equity: number][];
}

export interface Check {
  ok: boolean | null;
  text: string;
  about?: 'account' | 'ai' | 'markets' | 'world';
}

export interface Size {
  volume: number;
  risk_money: number;
  reason: string;
}
