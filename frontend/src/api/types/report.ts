// The JSON shapes of web/analytics.py: closed trades turned into figures.
export interface Summary {
  trades: number;
  pnl: number;
  win_rate: number | null;
  profit_factor: number | null;
  expectancy_r: number | null;
  average_win: number | null;
  average_loss: number | null;
  payoff: number | null;
  best: number | null;
  worst: number | null;
  win_streak: number;
  loss_streak: number;
  hold_hours: number | null;
}

export interface Slot {
  slot: number;
  trades: number;
  pnl: number;
}

export interface DayResult {
  date: string;
  pnl: number;
  trades: number;
}

export interface Comparison extends Summary {
  name: string;
  /** Running total of the results. */
  curve: number[];
}

export interface Report {
  summary: Summary & { max_drawdown: number; sharpe: number | null };
  previous: Summary | null;
  start_equity: number | null;
  equity: [time: number, equity: number, drawdown: number][];
  days: DayResult[];
  hours: Slot[];
  weekdays: Slot[];
  strategies: Comparison[];
  markets: Comparison[];
  histogram: { from: number; to: number; trades: number }[];
}
