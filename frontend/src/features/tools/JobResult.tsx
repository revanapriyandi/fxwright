import type { UseMutationResult } from '@tanstack/react-query';
import type { ReactElement, ReactNode } from 'react';

import { Loading } from '@/components/Loading';
import { Note } from '@/components/Note';
import { useJobState } from '@/components/status';

interface Props<T> {
  name: string;
  job: UseMutationResult<T, Error, object>;
  wait: string;
  children: (result: T) => ReactNode;
}

/** The result of the run just started, or of the last one before this page was opened. */
export function JobResult<T>({ name, job, wait, children }: Props<T>): ReactElement {
  const last = useJobState(name);
  const result = job.data ?? (last?.ok ? (last.result as T) : undefined);
  if (job.isPending) return <Loading text={wait} />;
  if (job.error) return <Note tone="bad">{job.error.message}</Note>;
  return <div aria-live="polite">{result !== undefined && children(result)}</div>;
}
