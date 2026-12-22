import { type ReactElement, useId } from 'react';
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  XAxis,
  YAxis,
} from 'recharts';

import {
  type ChartConfig,
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
} from '@/components/ui/chart';
import {
  formatDay,
  formatMoment,
  formatNumber,
  formatTime as formatClock,
} from '@/lib/format';
import { t } from '@/lib/i18n';
import { cn } from '@/lib/utils';

import { ChartTip } from './ChartTip';
import { ChartFrame } from './ChartFrame';
import { TICK } from './look';

export type Row = { time: number } & Record<string, number | null>;

export interface Series {
  key: string;
  name: string;
  color: string;
  /** Fill the space below the line. */
  area?: boolean;
}

export interface Level {
  value: number;
  text: string;
}

interface Props {
  label: string;
  rows: Row[];
  series: Series[];
  levels?: Level[];
  /** Draw a line at zero and keep it in view. */
  zero?: boolean;
  format?: (value: number) => string;
  formatTime?: (time: number) => string;
  formatTitle?: (time: number) => string;
  className?: string;
}

const NO_LEVELS: Level[] = [];
const SHORT = 3 * 86_400; // seconds; below it, dates alone would repeat on the axis

const axisFormat = (rows: Row[]): ((time: number) => string) =>
  rows.length > 0 && rows[rows.length - 1].time - rows[0].time < SHORT
    ? formatClock
    : formatDay;

const Gradients = ({ id, series }: { id: string; series: Series[] }): ReactElement => (
  <defs>
    {series.map(({ key, color }) => (
      <linearGradient key={key} id={`${id}-${key}`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor={color} stopOpacity={0.3} />
        <stop offset="1" stopColor={color} stopOpacity={0.02} />
      </linearGradient>
    ))}
  </defs>
);

const drawLevel = ({ value, text }: Level): ReactElement => (
  <ReferenceLine
    key={text}
    y={value}
    stroke="var(--warn)"
    strokeDasharray="5 4"
    label={{ value: text, position: 'insideTopLeft', fill: 'var(--warn)', fontSize: 11 }}
  />
);

function drawSeries({ key, name, color, area }: Series, id: string): ReactElement {
  const look = {
    dataKey: key,
    name,
    stroke: color,
    strokeWidth: 2,
    connectNulls: true,
    // Fresh numbers arrive every few seconds; drawing the line anew each time would distract.
    isAnimationActive: false,
  };
  return area ? (
    <Area key={key} {...look} fill={`url(#${id}-${key})`} />
  ) : (
    <Line key={key} {...look} dot={false} />
  );
}

/** Lines or areas over time, on one value axis. */
export function TimeChart(props: Props): ReactElement {
  const { label, rows, series, levels = NO_LEVELS, zero, className } = props;
  const {
    format = formatNumber,
    formatTime = axisFormat(rows),
    formatTitle = formatMoment,
  } = props;
  const id = useId();
  const config: ChartConfig = Object.fromEntries(
    series.map(({ key, name, color }) => [key, { label: name, color }]),
  );
  return (
    <ChartFrame
      label={label}
      rows={rows}
      columns={[
        { title: t('Time'), cell: (row) => formatTitle(row.time) },
        ...series.map(({ key, name }) => ({
          title: name,
          numeric: true,
          cell: (row: Row) => (row[key] === null ? '–' : format(row[key])),
        })),
      ]}
    >
      <ChartContainer
        config={config}
        className={cn('aspect-auto h-56 min-h-0 w-full flex-auto', className)}
      >
        <ComposedChart data={rows} margin={{ top: 12, right: 8, left: 0, bottom: 0 }}>
          <Gradients id={id} series={series} />
          <CartesianGrid vertical={false} />
          <XAxis
            dataKey="time"
            type="number"
            domain={['dataMin', 'dataMax']}
            tickFormatter={formatTime}
            tick={TICK}
            tickLine={false}
            axisLine={false}
            tickMargin={8}
            minTickGap={48}
          />
          <YAxis
            domain={[zero ? (min: number) => Math.min(min, 0) : 'auto', 'auto']}
            tickFormatter={format}
            tick={TICK}
            tickLine={false}
            axisLine={false}
            width={58}
          />
          <ChartTooltip
            cursor={{ stroke: 'var(--muted-foreground)', strokeDasharray: '3 3' }}
            content={<ChartTip title={formatTitle} format={format} />}
          />
          {series.length > 1 && <ChartLegend content={<ChartLegendContent />} />}
          {zero && <ReferenceLine y={0} stroke="var(--input)" />}
          {levels.map(drawLevel)}
          {series.map((one) => drawSeries(one, id))}
        </ComposedChart>
      </ChartContainer>
    </ChartFrame>
  );
}
