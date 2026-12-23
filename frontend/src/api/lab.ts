// What the page with the tools asks for.
import { useQuery, type UseQueryResult } from '@tanstack/react-query';

import { get } from './client';
import type { AiBudgets, Idea, MarketCost, MarketHours, Strength, WhatIf } from './types';

const MINUTE = 60_000;

/** What every connected AI has left. The server keeps an answer for two minutes. */
export const useAiBudgets = (): UseQueryResult<AiBudgets> =>
  useQuery({
    queryKey: ['ai-quota'],
    queryFn: () => get<AiBudgets>('ai/quota'),
    refetchInterval: MINUTE,
  });

export const useIdeas = (): UseQueryResult<{ ideas: Idea[] }> =>
  useQuery({
    queryKey: ['research'],
    queryFn: () => get<{ ideas: Idea[] }>('research'),
  });

export const useWhatIf = (): UseQueryResult<WhatIf> =>
  useQuery({ queryKey: ['what-if'], queryFn: () => get<WhatIf>('what-if') });

export const useStrength = (): UseQueryResult<Strength> =>
  useQuery({
    queryKey: ['strength'],
    queryFn: () => get<Strength>('strength'),
    refetchInterval: MINUTE,
  });

export const useCosts = (): UseQueryResult<{ timeframe: string; rows: MarketCost[] }> =>
  useQuery({
    queryKey: ['costs'],
    queryFn: () => get<{ timeframe: string; rows: MarketCost[] }>('costs'),
    refetchInterval: MINUTE,
  });

export const useHours = (symbol: string): UseQueryResult<MarketHours> =>
  useQuery({
    queryKey: ['hours', symbol],
    queryFn: () => get<MarketHours>(`hours?symbol=${encodeURIComponent(symbol)}`),
    staleTime: 60 * MINUTE,
  });
