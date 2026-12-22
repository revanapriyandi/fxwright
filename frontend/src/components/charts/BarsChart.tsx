import type { ReactElement } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  XAxis,
  YAxis,
} from 'recharts';

import { ChartContainer, ChartTooltip } from '@/components/ui/chart';
import { formatNumber } from '@/lib/format';
import { cn } from '@/lib/utils';

import { ChartTip } from './ChartTip';
import { ChartFrame } from './ChartFrame';
import { TICK } from './look';

export interface BarRow {
  name: string;
  value: number;
  /** A longer name for the tooltip and the table. */
  title?: string;
}

interface Props {
  label: string;
  valueName: string;
  rows: BarRow[];
  format?: (value: number) => string;
  /** Colour by sign, for money. Otherwise all bars look the same. */
  signed?: boolean;
  className?: string;
}

function colorOf({ value }: BarRow, signed?: boolean): string {
  if (!signed) return 'var(--series-1)';
  return value >= 0 ? 'var(--up)' : 'var(--down)';
}

export function BarsChart(props: Props): ReactElement {
  const { label, valueName, rows, format = formatNumber, signed, className } = props;
  const titleOf = (row: BarRow): string => row.title ?? row.name;
  const data = rows.map((row, index) => ({ ...row, index }));
  return (
    <ChartFrame
      label={label}
      rows={rows}
      columns={[
        { title: '', cell: titleOf },
        { title: valueName, numeric: true, cell: (row) => format(row.value) },
      ]}
    >
      <ChartContainer
        config={{ value: { label: valueName } }}
        className={cn('aspect-auto h-52 min-h-0 w-full flex-auto', className)}
      >
        <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid vertical={false} />
          <XAxis
            dataKey="index"
            tickFormatter={(index: number) => rows[index]?.name ?? ''}
            tick={TICK}
            tickLine={false}
            axisLine={false}
            tickMargin={8}
            minTickGap={16}
          />
          <YAxis
            tick={TICK}
            tickFormatter={format}
            tickLine={false}
            axisLine={false}
            width={48}
          />
          <ChartTooltip
            cursor={{ fill: 'var(--muted)' }}
            content={<ChartTip title={(index) => titleOf(rows[index])} format={format} />}
          />
          <ReferenceLine y={0} stroke="var(--input)" />
          <Bar
            dataKey="value"
            name={valueName}
            radius={3}
            maxBarSize={28}
            isAnimationActive={false}
          >
            {rows.map((row) => (
              <Cell key={titleOf(row)} fill={colorOf(row, signed)} />
            ))}
          </Bar>
        </BarChart>
      </ChartContainer>
    </ChartFrame>
  );
}
