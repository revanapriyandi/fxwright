import { useMutation } from '@tanstack/react-query';

import { runJob } from '@/api/client';
import type { Check } from '@/api/types';

import type { Setup } from '../types';

/** Runs every check on the draft, before anything is saved. */
export function useVerify({ draft }: Setup) {
  return useMutation({
    mutationFn: () =>
      runJob<Check[]>('verify', { config: draft.values, secrets: draft.secrets }),
  });
}
