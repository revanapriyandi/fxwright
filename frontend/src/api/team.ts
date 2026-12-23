// The agents: who they are, what they are doing, and what their decisions were made of.
import {
  useMutation,
  type UseMutationResult,
  useQuery,
  useQueryClient,
  type UseQueryResult,
} from '@tanstack/react-query';

import { get, post } from './client';
import type { Attempt, Member, TeamLive, TeamOverview } from './types/team';
import type { Thought, ThoughtRow } from './types/thought';

const SECOND = 1000;

/** Whether a decision is on its way. */
export const isActive = (live: TeamLive | undefined): boolean =>
  Object.values(live?.rounds ?? {}).some(({ ended }) => ended === null);

const isLively = (live: TeamLive | undefined): boolean =>
  isActive(live) || Boolean(live?.replying.length);

/** Every second while somebody works, slower while all are quiet. */
export const useTeamLive = (): UseQueryResult<TeamLive> =>
  useQuery({
    queryKey: ['team', 'live'],
    queryFn: () => get<TeamLive>('team/live'),
    refetchInterval: ({ state }) => (isLively(state.data) ? SECOND : 3 * SECOND),
  });

export const useTeam = (): UseQueryResult<TeamOverview> =>
  useQuery({
    queryKey: ['team', 'overview'],
    queryFn: () => get<TeamOverview>('team'),
    refetchInterval: 15 * SECOND,
  });

export const useThoughts = (): UseQueryResult<ThoughtRow[]> =>
  useQuery({
    queryKey: ['team', 'thoughts'],
    queryFn: () => get<ThoughtRow[]>('thoughts?limit=100'),
    refetchInterval: 10 * SECOND,
  });

export const useThought = (id: number | null): UseQueryResult<Thought> =>
  useQuery({
    queryKey: ['team', 'thought', id],
    queryFn: () => get<Thought>(`thought?id=${id}`),
    enabled: id !== null,
    refetchInterval: ({ state }) => (state.data?.measuring ? 3 * SECOND : false),
  });

export function useDecideNow(): UseMutationResult<unknown, Error, void> {
  const queries = useQueryClient();
  return useMutation({
    mutationFn: () => post('bot', { action: 'decide' }),
    onSuccess: () => queries.invalidateQueries({ queryKey: ['team', 'live'] }),
  });
}

export function useMeasure(id: number): UseMutationResult<unknown, Error, void> {
  const queries = useQueryClient();
  return useMutation({
    mutationFn: () => post('team/measure', { id }),
    onSuccess: () => queries.invalidateQueries({ queryKey: ['team', 'thought', id] }),
  });
}

/** What an agent would have said at the latest decision. Nothing is stored or traded. */
export const useAttempt = (): UseMutationResult<Attempt, Error, Member> =>
  useMutation({ mutationFn: (member) => post<Attempt>('team/try', { member }) });

/** The owner speaks to the agents. Their answers arrive one by one in `useTeamLive`. */
export function useSay(): UseMutationResult<
  unknown,
  Error,
  { text: string; symbol: string }
> {
  const queries = useQueryClient();
  return useMutation({
    mutationFn: (said) => post('team/say', said),
    onSuccess: () => queries.invalidateQueries({ queryKey: ['team', 'live'] }),
  });
}
