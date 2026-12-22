// Questions about the market and the whole account, answered by the broker itself.
import { keepPreviousData, useQuery, type UseQueryResult } from '@tanstack/react-query';

import { get } from './client';
import type {
  AccountHistory,
  AccountView,
  AgentState,
  Alert,
  CandleSet,
  Headline,
  IndicatorInfo,
  JournalLine,
  MarketList,
} from './types';

const SECOND = 1000;

export interface MarketSearch {
  search?: string;
  group?: string;
  /** Only these markets. */
  names?: string[];
  /** Only markets that suit the account. */
  good?: boolean;
  limit?: number;
}

/** The server searches, so a broker with thousands of markets stays fast. */
export function useMarkets(
  { search = '', group = '', names, good, limit }: MarketSearch = {},
  enabled = true,
): UseQueryResult<MarketList> {
  const query = new URLSearchParams({ search, group });
  if (names) query.set('names', names.join(','));
  if (good) query.set('good', '1');
  if (limit) query.set('limit', String(limit));
  return useQuery({
    queryKey: ['markets', String(query)],
    queryFn: () => get<MarketList>(`markets?${query}`),
    refetchInterval: 10 * SECOND,
    placeholderData: keepPreviousData,
    enabled,
  });
}

export interface StudySpec {
  id: string;
  params: Record<string, number>;
}

export interface CandleRequest {
  symbol: string;
  timeframe: string;
  count: number;
  studies?: StudySpec[];
  /** Only bars before this moment. Such a request is made once. */
  end?: number;
}

export function useCandles(request: CandleRequest): UseQueryResult<CandleSet> {
  const { symbol, timeframe, count, studies = [], end } = request;
  const query = new URLSearchParams({ symbol, timeframe, count: String(count) });
  if (studies.length) query.set('studies', JSON.stringify(studies));
  if (end) query.set('end', String(end));
  return useQuery({
    queryKey: ['candles', symbol, timeframe, String(query)],
    queryFn: () => get<CandleSet>(`candles?${query}`),
    refetchInterval: end ? false : 3 * SECOND,
    // More bars or another indicator must not empty the chart; another market must.
    placeholderData: (old) =>
      old?.symbol === symbol && old.timeframe === timeframe ? old : undefined,
  });
}

export const useIndicators = (): UseQueryResult<IndicatorInfo[]> =>
  useQuery({
    queryKey: ['indicators'],
    queryFn: () => get<IndicatorInfo[]>('indicators'),
    staleTime: Infinity,
  });

function useFresh<T>(path: string, seconds: number, enabled = true): UseQueryResult<T> {
  return useQuery({
    queryKey: path.split('?'),
    queryFn: () => get<T>(path),
    refetchInterval: seconds * SECOND,
    placeholderData: keepPreviousData,
    enabled,
    retry: false,
  });
}

/** The whole account, not only the trades of the bot. Needs MetaTrader 5. */
export const useAccount = (): UseQueryResult<AccountView> => useFresh('account', 2);
export const useAccountHistory = (days: number): UseQueryResult<AccountHistory> =>
  useFresh(`history?days=${days}`, 20);
export const useJournal = (
  source: 'terminal' | 'experts',
): UseQueryResult<JournalLine[]> => useFresh(`journal?source=${source}`, 5);
export const useAlerts = (): UseQueryResult<Alert[]> => useFresh('alerts', 2);
export const useHeadlines = (): UseQueryResult<Headline[]> => useFresh('headlines', 60);
export const useLibrary = (name: 'articles' | 'code'): UseQueryResult<Headline[]> =>
  useFresh(`library?name=${name}`, 3600);

export const useAgent = (enabled: boolean): UseQueryResult<AgentState> =>
  useQuery({
    queryKey: ['agent'],
    queryFn: () => get<AgentState>('agent'),
    refetchInterval: ({ state }) => (state.data?.busy ? 0.7 * SECOND : 5 * SECOND),
    enabled,
  });
