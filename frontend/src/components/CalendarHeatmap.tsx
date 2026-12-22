import type { ReactElement } from 'react';

import type { DayResult } from '@/api/types';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import {
  formatDate,
  formatGain,
  formatMonthName,
  formatWeekdayShort,
} from '@/lib/format';
import { t } from '@/lib/i18n';
import { cn } from '@/lib/utils';

const DAY_MS = 86_400_000;
const WORKDAYS = 5;

interface Week {
  start: Date;
  days: (DayResult | null)[];
}

const isoDate = (date: Date): string => date.toISOString().slice(0, 10);

/** The last weeks as columns from Monday to Friday. Dates are plain days, without a zone. */
function toWeeks(results: DayResult[], count: number): Week[] {
  const known = new Map(results.map((day) => [day.date, day]));
  const newest = results.at(-1)?.date ?? isoDate(new Date());
  const last = new Date(`${newest}T00:00:00Z`);
  const monday = last.getTime() - ((last.getUTCDay() + 6) % 7) * DAY_MS;
  return Array.from({ length: count }, (_, i) => {
    const start = new Date(monday - (count - 1 - i) * 7 * DAY_MS);
    const days = Array.from(
      { length: WORKDAYS },
      (_day, k) => known.get(isoDate(new Date(start.getTime() + k * DAY_MS))) ?? null,
    );
    return { start, days };
  });
}

const seconds = (date: string): number => Date.parse(`${date}T12:00:00Z`) / 1000;

function Cell({
  day,
  most,
  currency,
}: {
  day: DayResult | null;
  most: number;
  currency: string;
}) {
  if (!day) return <span className="rounded-[3px] bg-muted/60" />;
  const strength = 25 + Math.round((Math.abs(day.pnl) / most) * 75);
  const color = day.pnl >= 0 ? 'var(--up)' : 'var(--down)';
  const text = `${formatDate(seconds(day.date))}: ${formatGain(day.pnl, currency)}, ${t('{n} trades', { n: day.trades })}`;
  return (
    <Tooltip>
      <TooltipTrigger
        aria-label={text}
        className="grid place-items-center rounded-[3px] text-[0.6rem] font-bold text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        style={{ background: `color-mix(in oklab, ${color} ${strength}%, var(--card))` }}
      >
        {/* The sign keeps gains and losses apart without colour. */}
        {day.pnl >= 0 ? '+' : '−'}
      </TooltipTrigger>
      <TooltipContent>{text}</TooltipContent>
    </Tooltip>
  );
}

/** Whether a month name fits above this week: at the start of a month, with room beside it. */
function startsMonth(weeks: Week[], i: number): boolean {
  const month = (k: number): number | undefined => weeks[k]?.start.getUTCMonth();
  return month(i) !== month(i - 1) && month(i) === month(i + 1);
}

interface Props {
  days: DayResult[];
  currency: string;
  weeks?: number;
  className?: string;
}

/** Results per trading day. The stronger the colour, the larger the result. */
export function CalendarHeatmap({
  days,
  currency,
  weeks = 16,
  className,
}: Props): ReactElement {
  const columns = toWeeks(days, weeks);
  const most = Math.max(...days.map((day) => Math.abs(day.pnl)), 1e-9);
  return (
    <div className={cn('flex gap-1', className)}>
      <div className="grid grid-rows-[1rem_repeat(5,1.75rem)] gap-1 text-[0.65rem] text-muted-foreground">
        <span />
        {columns[0].days.map((_, k) => (
          <span key={k} className="flex items-center pr-1">
            {formatWeekdayShort(k)}
          </span>
        ))}
      </div>
      {columns.map((week, i) => (
        <div
          key={week.start.getTime()}
          className="grid min-w-5 flex-1 grid-rows-[1rem_repeat(5,1.75rem)] gap-1"
        >
          <span className="overflow-visible text-[0.65rem] whitespace-nowrap text-muted-foreground">
            {startsMonth(columns, i) && formatMonthName(week.start.getTime() / 1000)}
          </span>
          {week.days.map((day, k) => (
            <Cell key={k} day={day} most={most} currency={currency} />
          ))}
        </div>
      ))}
    </div>
  );
}
