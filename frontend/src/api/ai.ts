// Questions to the language models, and to their providers.
import { useQuery, useQueryClient, type UseQueryResult } from '@tanstack/react-query';

import { lang } from '@/lib/i18n';

import { get, post } from './client';
import type { AiConnection, AiHealth, AiModel, Experience, InsightAnswer } from './types';

const SECOND = 1000;
const TEN_MINUTES = 600 * SECOND;
type Secrets = Record<string, string>;

export type InsightTopic =
  | 'overview'
  | 'performance'
  | 'strategies'
  | 'decision'
  | 'trade'
  | 'position'
  | 'market'
  | 'event'
  | 'exposure'
  | 'log'
  | 'settings'
  | 'agents';

export const searchModels = (
  connection: AiConnection,
  secrets: Secrets,
  search: string,
): Promise<AiModel[]> => post<AiModel[]>('ai/models', { connection, secrets, search });

/** The provider answers, also with a key that has not been saved yet. */
export function useModelSearch(
  connection: AiConnection,
  secrets: Secrets,
  search: string,
): UseQueryResult<AiModel[]> {
  const { provider, account, url } = connection;
  return useQuery({
    queryKey: ['models', provider, account, url, search, Object.keys(secrets).join()],
    queryFn: () => searchModels(connection, secrets, search),
    staleTime: TEN_MINUTES,
    retry: false,
  });
}

export const checkConnection = (
  connection: AiConnection,
  secrets: Secrets,
): Promise<{ ok: boolean; text: string }> => post('ai/check', { connection, secrets });

/** Which AI rests, and how much each one did today. */
export const useAiHealth = (): UseQueryResult<Partial<Record<string, AiHealth>>> =>
  useQuery({
    queryKey: ['ai-health'],
    queryFn: () => get<Partial<Record<string, AiHealth>>>('ai/health'),
    refetchInterval: 10 * SECOND,
  });

export const useExperience = (): UseQueryResult<Experience> =>
  useQuery({
    queryKey: ['experience'],
    queryFn: () => get<Experience>('experience'),
    refetchInterval: 60 * SECOND,
  });

export function useInsight({ topic, facts }: { topic: InsightTopic; facts: unknown }) {
  const ask = (again: boolean): Promise<InsightAnswer> =>
    post<InsightAnswer>('insight', { topic, facts, language: lang, again });
  const queries = useQueryClient();
  const queryKey = ['insight', topic, JSON.stringify(facts)];
  const query = useQuery({
    queryKey,
    // Asked a second time, the server must not repeat what it remembers.
    queryFn: () => ask(queries.getQueryData(queryKey) !== undefined),
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    retry: false,
  });
  return { ...query, again: () => void query.refetch() };
}
