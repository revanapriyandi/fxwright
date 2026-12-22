import type { ReactElement, ReactNode } from 'react';

import { cn } from '@/lib/utils';

interface Props {
  name: string;
  value: ReactNode;
  /** A line below, such as a comparison with the period before. */
  note?: ReactNode;
  className?: string;
}

/** One key figure. */
export const Stat = ({ name, value, note, className }: Props): ReactElement => (
  <div className={cn('grid content-start gap-1', className)}>
    <span className="text-xs text-muted-foreground">{name}</span>
    <span className="text-xl font-semibold tracking-tight">{value}</span>
    {note && <span className="text-xs text-muted-foreground">{note}</span>}
  </div>
);
