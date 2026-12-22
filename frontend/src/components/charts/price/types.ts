import type { StudySpec } from '@/api/desk';
import type { CandleSet, IndicatorInfo, Outlook } from '@/api/types';

export type ChartStyle = 'candles' | 'bars' | 'line' | 'area';

/** What one chart shows. Every chart panel has its own. */
export interface ChartSetup {
  symbol: string;
  timeframe: string;
  style: ChartStyle;
  studies: StudySpec[];
  /** Trades of the bot, open positions and the chances seen by the AI. */
  showsBot: boolean;
}

/** A price line of a position or order. */
export interface Level {
  price: number;
  text: string;
  tone: 'up' | 'down' | 'entry';
}

export interface TradeMark {
  time: number;
  side: number;
}

export interface ChartData {
  candles: CandleSet;
  indicators: IndicatorInfo[];
  levels: Level[];
  marks: TradeMark[];
  /** The AI's estimate, when it exists for this market and bar length. */
  outlook: Outlook | null;
}
