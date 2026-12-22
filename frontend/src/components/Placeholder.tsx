import type { ReactElement } from 'react';

import { Skeleton } from '@/components/ui/skeleton';
import { t } from '@/lib/i18n';
import { cn } from '@/lib/utils';

const ROWS = [92, 78, 85, 64, 88, 72];
const HEIGHTS = [34, 52, 45, 63, 57, 74, 66, 58, 80, 71, 88, 79, 92, 84];

/** The outline of a table. */
const Rows = (): ReactElement => (
  <div className="grid gap-3 p-3">
    {ROWS.map((width, i) => (
      <div
        key={width}
        className="flex items-center gap-3"
        style={{ opacity: 1 - i * 0.13 }}
      >
        <Skeleton className="h-3 w-14 shrink-0" />
        <Skeleton className="h-3" style={{ width: `${width}%` }} />
      </div>
    ))}
  </div>
);

/** The outline of a chart. */
const Chart = ({ className }: { className: string }): ReactElement => (
  <div className={cn('flex items-end gap-2 overflow-hidden rounded-lg p-3', className)}>
    {HEIGHTS.map((height, i) => (
      <Skeleton
        key={i}
        className="min-w-0 flex-1 rounded-sm"
        style={{ height: `${height}%`, animationDelay: `${i * 70}ms` }}
      />
    ))}
  </div>
);

/** Holds the place of what arrives within a moment, in roughly its shape. */
export const Placeholder = ({ chart }: { chart?: string }): ReactElement => (
  <div role="status">
    {chart ? <Chart className={chart} /> : <Rows />}
    <span className="sr-only">{t('Loading')}</span>
  </div>
);
