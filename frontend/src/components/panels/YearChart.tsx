import type { ReactElement } from 'react';

import { type Level, TimeChart } from '@/components/charts/TimeChart';
import { formatDate, formatMonth } from '@/lib/format';
import { t } from '@/lib/i18n';

export interface YearPoint {
  time: number;
  value: number;
}

interface Props {
  title: string;
  help: string;
  points: YearPoint[];
  levels?: Level[];
  format: (value: number) => string;
}

/** A small chart of one series over the past year, with its latest value. */
export function YearChart({ title, help, points, levels, format }: Props): ReactElement {
  const last = points[points.length - 1]?.value;
  return (
    <div className="flex min-w-0 flex-col">
      <h3 className="flex justify-between gap-3 text-xs">
        {title} {last !== undefined && <b className="font-semibold">{format(last)}</b>}
      </h3>
      <p className="text-[0.7rem] text-muted-foreground">{help}</p>
      <div className="min-h-0 flex-1">
        <TimeChart
          label={title}
          rows={points.map(({ time, value }) => ({ time, value }))}
          series={[
            { key: 'value', name: t('Value'), color: 'var(--series-1)', area: true },
          ]}
          levels={levels}
          format={format}
          formatTime={formatMonth}
          formatTitle={formatDate}
        />
      </div>
    </div>
  );
}
