import type { ReactElement } from 'react';

interface Item {
  dataKey?: unknown;
  name?: unknown;
  value?: unknown;
  color?: string;
}

interface Props {
  title: (label: number) => string;
  format: (value: number) => string;
  /** Filled in by the chart library. */
  active?: boolean;
  label?: unknown;
  payload?: Item[];
}

/** The box beside the pointer: a title and one line per series. */
export function ChartTip({
  title,
  format,
  active,
  label,
  payload,
}: Props): ReactElement | null {
  if (!active || !payload?.length) return null;
  return (
    <div className="grid min-w-36 gap-1.5 rounded-lg border bg-popover px-3 py-2 text-xs shadow-xl">
      <strong className="font-medium">{title(Number(label))}</strong>
      {payload.map((item) => (
        <div key={String(item.dataKey)} className="flex items-center gap-2">
          <i className="h-1 w-3 rounded-full" style={{ background: item.color }} />
          <span className="text-muted-foreground">{String(item.name)}</span>
          <b className="ml-auto pl-4 font-medium">{format(Number(item.value))}</b>
        </div>
      ))}
    </div>
  );
}
