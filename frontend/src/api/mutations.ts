import {
  useMutation,
  type UseMutationResult,
  useQueryClient,
} from '@tanstack/react-query';

import { post, runJob } from './client';

export type BotAction = 'start' | 'stop' | 'halt' | 'resume' | 'learn';

/** Tell the bot something, then fetch its new state. */
export function useBotAction(): UseMutationResult<unknown, Error, BotAction> {
  const queries = useQueryClient();
  return useMutation({
    mutationFn: (action: BotAction) => post('bot', { action }),
    onSuccess: () => queries.invalidateQueries({ queryKey: ['state'] }),
  });
}

/** Run a job of the server and keep its result. */
export const useJob = <T>(name: string): UseMutationResult<T, Error, object> =>
  useMutation({ mutationFn: (options: object) => runJob<T>(name, options) });
