import { createContext, useContext } from 'react';

import type { Report, Trade } from '@/api/types';

export interface Filter {
  /** Days to look back, 0 for everything. */
  days: number;
  symbol: string;
  strategy: string;
}

interface Results {
  filter: Filter;
  setFilter: (filter: Filter) => void;
  report: Report;
  /** The closed trades that the filter lets through, newest first. */
  trades: Trade[];
}

/** What the panels of this page have in common. */
export const ResultsContext = createContext<Results | null>(null);

export function useResults(): Results {
  const results = useContext(ResultsContext);
  if (!results) throw new Error('ResultsContext is missing');
  return results;
}
