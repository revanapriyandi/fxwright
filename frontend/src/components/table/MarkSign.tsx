import { CircleAlert, CircleCheck, Info, TriangleAlert } from 'lucide-react';
import type { ReactElement } from 'react';

import { cn } from '@/lib/utils';

import type { Mark } from './types';

const LOOK = {
  good: [CircleCheck, 'text-up'],
  bad: [CircleAlert, 'text-down'],
  warn: [TriangleAlert, 'text-warn'],
  info: [Info, 'text-primary'],
} as const;

/** A sign with the reason behind it, so a mark never depends on colour alone. */
export function MarkSign({ mark }: { mark: Mark }): ReactElement {
  const [Icon, color] = LOOK[mark.tone];
  return (
    <span title={mark.text} className="mr-1.5 inline-block align-[-2px]">
      <Icon aria-hidden className={cn('size-3.5', color)} />
      <span className="sr-only">{mark.text} </span>
    </span>
  );
}
