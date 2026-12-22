// The JSON shapes of web/planner.py, playbook.py and web/cleanup.py.

/** What was measured about a market for one bar length. */
export interface MarketRating {
  spread_pct_of_stop: number | null;
  smallest_risk_pct: number;
  needs_profile: string | null;
}

export interface MarketChoice {
  symbol: string;
  frames: Partial<Record<string, MarketRating>>;
}

export interface PlannedMarket {
  symbol: string;
  timeframe: string;
  strategies: string[];
  reason: string;
  rated: MarketRating;
}

export interface TradingPlan {
  /** Empty without an AI. */
  summary: string;
  markets: PlannedMarket[];
  profile: string;
  profile_reason: string;
  strategies: string[];
  strategies_reason: string;
  risk: Record<string, number>;
  mission: string;
  wake_minutes: number;
  /** Markdown. */
  rules: string;
  caution: string;
  questions: { question: string; options: string[] }[];
}

export interface PlaybookFile {
  name: string;
  text: string;
  time: number;
}

export type DataPart =
  'journal' | 'experience' | 'models' | 'prices' | 'playbook' | 'keys' | 'settings';

export type Stored = Record<DataPart, Record<string, number>>;
