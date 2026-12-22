export interface Spec {
  name: string;
  tick_size: number;
  tick_value: number;
  volume_min: number;
  volume_step: number;
  volume_max: number;
  min_stop_distance: number;
}

export interface Candles {
  time: number[];
  open: number[];
  high: number[];
  low: number[];
  close: number[];
}

export interface Outlook extends Candles {
  symbol: string;
  timeframe: string;
  seconds: number;
  outcome: string;
  /** Moving averages of 20 and 50 bars. */
  fast: number[];
  slow: number[];
  spread: number;
  atr: number;
  regime: string | null;
  spec: Spec;
  position: { side: number; open_price: number; sl: number; tp: number } | null;
  buy?: (number | null)[];
  sell?: (number | null)[];
  threshold?: number;
}

export interface Context {
  series: Partial<
    Record<'vix' | 'uncertainty' | 'us2y' | 'us10y', [day: string, value: number][]>
  >;
  enabled: boolean;
  turmoil: { enabled: boolean; reduce_above_vix: number; stop_above_vix: number };
}

export interface NewsEvent {
  time: number;
  currency: string;
  title: string;
  impact: 'High' | 'Medium' | 'Low' | 'Holiday';
  forecast: string;
  previous: string;
  /** For a currency of the bot's markets. */
  mine: boolean;
  /** The bot opens nothing around it. */
  blocks: boolean;
}

export interface Events {
  enabled: boolean;
  available: boolean;
  before: number;
  after: number;
  events: NewsEvent[];
}
