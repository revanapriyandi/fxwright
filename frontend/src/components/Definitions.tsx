import type { ReactElement, ReactNode } from 'react';

import { cn } from '@/lib/utils';

interface Props {
  items: [name: string, value: ReactNode][];
  className?: string;
}

/** Name and value pairs, one per line. */
export const Definitions = ({ items, className }: Props): ReactElement => (
  <dl className={cn('divide-y text-xs', className)}>
    {items.map(([name, value]) => (
      <div key={name} className="flex flex-wrap justify-between gap-x-6 gap-y-1 py-1.5">
        <dt className="text-muted-foreground">{name}</dt>
        <dd className="font-medium">{value}</dd>
      </div>
    ))}
  </dl>
);
