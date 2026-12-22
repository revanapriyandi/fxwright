import type { UseQueryResult } from '@tanstack/react-query';
import type { ReactElement, ReactNode } from 'react';

import { Note } from './Note';
import { Placeholder } from './Placeholder';

interface Props<T> {
  query: UseQueryResult<T>;
  /** For a chart: its size, as classes. Otherwise a list is expected. */
  size?: string;
  children: (data: T) => ReactNode;
}

/** Waits for an answer, then shows it, or says what went wrong. */
export function Loaded<T>({ query, size, children }: Props<T>): ReactElement {
  if (query.data !== undefined) return <>{children(query.data)}</>;
  if (query.error) return <Note tone="bad">{query.error.message}</Note>;
  return <Placeholder chart={size} />;
}
