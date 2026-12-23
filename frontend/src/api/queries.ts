// One hook per question the screens ask. Answers are cached and shared between components.
import {
  keepPreviousData,
  useQueries,
  useQuery,
  type UseQueryResult,
} from '@tanstack/react-query';

import { setAccountCurrency } from '@/lib/money';

import { ApiError, get } from './client';
import type {
  AppState,
  Context,
  Decision,
  Events,
  Model,
  Outlook,
  Picture,
  Report,
  Settings,
  Terminals,
  Trade,
} from './types';

const SECOND = 1000;

/** Until somebody logs in the answer stays the same. Asking again would only empty the field that
    the password is being typed into, because a question without an answer yet shows as loading. */
export const isLocked = ({
  state: { error },
}: {
  state: { error: Error | null };
}): boolean => error instanceof ApiError && error.status === 401;

export const useAppState = (): UseQueryResult<AppState> =>
  useQuery({
    queryKey: ['state'],
    queryFn: async () => {
      const state = await get<AppState>('state');
      setAccountCurrency(state.status?.beat.currency ?? '');
      return state;
    },
    refetchInterval: (query) => {
      if (isLocked(query)) return false;
      const bot = query.state.data?.status?.bot;
      return bot?.starting || bot?.steps ? SECOND : 4 * SECOND;
    },
    refetchOnWindowFocus: (query) => !isLocked(query),
    refetchOnReconnect: (query) => !isLocked(query),
  });

export const useSettings = (): UseQueryResult<Settings> =>
  useQuery({
    queryKey: ['settings'],
    queryFn: () => get<Settings>('settings'),
    staleTime: Infinity,
  });

export const useTerminals = (): UseQueryResult<Terminals> =>
  useQuery({
    queryKey: ['terminals'],
    queryFn: () => get<Terminals>('terminals'),
    // Somebody may be installing or opening MetaTrader 5 right now.
    refetchInterval: 15 * SECOND,
  });

export interface ReportFilter {
  /** Days to look back, 0 for everything. */
  days: number;
  symbol?: string;
  strategy?: string;
}

export function useReport({
  days,
  symbol,
  strategy,
}: ReportFilter): UseQueryResult<Report> {
  const query = new URLSearchParams({
    days: String(days),
    symbol: symbol ?? '',
    strategy: strategy ?? '',
  });
  return useQuery({
    queryKey: ['report', String(query)],
    queryFn: () => get<Report>(`report?${query}`),
    refetchInterval: 60 * SECOND,
    placeholderData: keepPreviousData,
  });
}

const outlookQuery = (symbol: string) => ({
  queryKey: ['market', symbol],
  queryFn: () => get<Outlook | null>(`market?symbol=${encodeURIComponent(symbol)}`),
  refetchInterval: 20 * SECOND,
});

export const useOutlook = (
  symbol: string,
  enabled = true,
): UseQueryResult<Outlook | null> => useQuery({ ...outlookQuery(symbol), enabled });

export const useOutlooks = (symbols: string[]): UseQueryResult<Outlook | null>[] =>
  useQueries({ queries: symbols.map(outlookQuery) });

export interface DecisionFilter {
  symbol?: string;
  outcome?: string;
  limit: number;
}

export function useDecisions(filter: DecisionFilter): UseQueryResult<Decision[]> {
  const query = new URLSearchParams({
    symbol: filter.symbol ?? '',
    outcome: filter.outcome ?? '',
    limit: String(filter.limit),
  });
  return useQuery({
    queryKey: ['decisions', filter],
    queryFn: () => get<Decision[]>(`decisions?${query}`),
    refetchInterval: 20 * SECOND,
    placeholderData: keepPreviousData,
  });
}

/** `learned` is part of the key, so finished learning brings new results at once. */
export const useModels = (learned: number | null): UseQueryResult<Model[]> =>
  useQuery({
    queryKey: ['models', learned],
    queryFn: () => get<Model[]>('models'),
    staleTime: Infinity,
    placeholderData: keepPreviousData,
  });

function useStatic<T>(path: string): UseQueryResult<T> {
  return useQuery({
    queryKey: [path],
    queryFn: () => get<T>(path),
    staleTime: 60 * SECOND,
  });
}

export const useTrades = (): UseQueryResult<Trade[]> => useStatic('trades');
export const useContextSeries = (): UseQueryResult<Context> => useStatic('context');
export const useEvents = (): UseQueryResult<Events> => useStatic('events');
export const usePictures = (): UseQueryResult<Picture[]> => useStatic('pictures');
export const useLog = (): UseQueryResult<string[]> => useStatic('log');
