// The plan of the AI, the owner's rules, stored data and the file window.
import {
  useMutation,
  type UseMutationResult,
  useQuery,
  useQueryClient,
  type UseQueryResult,
} from '@tanstack/react-query';

import { get, post } from './client';
import type { DataPart, PlaybookFile, Stored } from './types';

export const usePlaybook = (): UseQueryResult<PlaybookFile[]> =>
  useQuery({
    queryKey: ['playbook'],
    queryFn: () => get<PlaybookFile[]>('playbook'),
  });

type Change = { write: { name: string; text: string } } | { remove: string };

/** Rules count from the next decision on, without a restart. */
export function useChangePlaybook(): UseMutationResult<PlaybookFile[], Error, Change> {
  const queries = useQueryClient();
  return useMutation({
    mutationFn: (change) =>
      'write' in change
        ? post<PlaybookFile[]>('playbook', change.write)
        : post<PlaybookFile[]>('playbook/remove', { name: change.remove }),
    onSuccess: (files) => queries.setQueryData(['playbook'], files),
  });
}

export const useStored = (): UseQueryResult<Stored> =>
  useQuery({ queryKey: ['stored'], queryFn: () => get<Stored>('stored') });

export function useErase() {
  const queries = useQueryClient();
  return useMutation({
    mutationFn: (parts: (DataPart | 'all')[]) =>
      post<{ configured: boolean }>('erase', { parts }),
    onSuccess: () => queries.invalidateQueries(),
  });
}

/** Opens the file window of the computer. An empty path means it was closed without a choice. */
export const pickFile = (start: string): Promise<{ path: string }> =>
  post('pick-file', { start });
