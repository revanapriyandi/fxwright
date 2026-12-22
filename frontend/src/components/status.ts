import { createContext, useContext } from 'react';

import type { AppState, JobState, Status } from '@/api/types';

interface Live {
  status: Status;
  jobs: AppState['jobs'];
}

/** The live state of the bot, for every component below the shell. */
export const StatusContext = createContext<Live | null>(null);

export function useLive(): Live {
  const live = useContext(StatusContext);
  if (!live) throw new Error('StatusContext is missing');
  return live;
}

export const useStatus = (): Status => useLive().status;
export const useJobState = (name: string): JobState | undefined => useLive().jobs[name];
