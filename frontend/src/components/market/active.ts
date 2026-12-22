import type { ChartSetup } from '@/components/charts/price/types';
import { createStore } from '@/lib/store';

const FIRST: ChartSetup = {
  symbol: '',
  timeframe: 'H1',
  style: 'candles',
  studies: [
    { id: 'ma', params: { period: 20 } },
    { id: 'ma', params: { period: 50 } },
  ],
  showsBot: true,
};

/** The main chart of every page. The signals, tables and the agent steer it as well. */
export const activeChart = createStore<ChartSetup>(FIRST, 'fxwright-chart');

export const showMarket = (symbol: string, more: Partial<ChartSetup> = {}): void =>
  activeChart.set((old) => ({ ...old, ...more, symbol }));
