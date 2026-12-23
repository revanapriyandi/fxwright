import { type ReactElement, useState } from 'react';

import { useStrength } from '@/api/lab';
import type { Strength as Found } from '@/api/types';
import { Choice } from '@/components/Choice';
import { Scroll } from '@/components/desk/Scroll';
import { HelpTip } from '@/components/HelpTip';
import { Loaded } from '@/components/Loaded';
import { formatNumber } from '@/lib/format';
import { t } from '@/lib/i18n';
import { cn } from '@/lib/utils';

import { SameBet } from './SameBet';

const PERIODS = [
  ['day', t('1 day')],
  ['week', t('1 week')],
  ['month', t('1 month')],
] as const;
type Period = (typeof PERIODS)[number][0];

// A day often moves less than a tenth of a percent, so one digit is not enough.
const signed = (value: number): string =>
  `${value > 0 ? '+' : ''}${formatNumber(value)}%`;

/** Bars to both sides of zero: to the right a currency rose, to the left it fell. */
function Bars({
  rows,
  period,
}: {
  rows: Found['currencies'];
  period: Period;
}): ReactElement {
  const known = rows
    .map((row) => ({ name: row.currency, value: row[period] }))
    .filter((row): row is { name: string; value: number } => row.value !== undefined)
    .sort((a, b) => b.value - a.value);
  const most = Math.max(...known.map((row) => Math.abs(row.value)), 0.01);
  return (
    <ul className="grid gap-1.5">
      {known.map(({ name, value }) => (
        <li key={name} className="grid grid-cols-[2.5rem_1fr_4rem] items-center gap-2">
          <span className="font-medium">{name}</span>
          <span aria-hidden className="relative h-4 rounded-sm bg-muted/50">
            <span className="absolute inset-y-0 left-1/2 w-px bg-border" />
            <span
              className={cn(
                'absolute inset-y-0.5',
                value >= 0 ? 'left-1/2 rounded-r bg-up' : 'right-1/2 rounded-l bg-down',
              )}
              style={{ width: `${(Math.abs(value) / most) * 50}%` }}
            />
          </span>
          <span className="text-right tabular-nums">{signed(value)}</span>
        </li>
      ))}
    </ul>
  );
}

/** Which currencies rise and fall now, and which markets are one bet in two places. */
export function Strength(): ReactElement {
  const [period, setPeriod] = useState<Period>('day');
  const query = useStrength();
  return (
    <Scroll>
      <Loaded query={query}>
        {(found) => (
          <div className="grid gap-5 text-sm">
            <section className="grid gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <Choice
                  label={t('Period')}
                  options={PERIODS}
                  value={period}
                  onPick={setPeriod}
                />
                <HelpTip
                  about={t('Currencies')}
                  text={t(
                    'How far each currency moved against all others, worked out from {n} pairs of your broker. It tells what has happened, not what comes next.',
                    { n: found.pairs },
                  )}
                />
              </div>
              <Bars rows={found.currencies} period={period} />
            </section>
            <SameBet rows={found.together} markets={found.markets} />
          </div>
        )}
      </Loaded>
    </Scroll>
  );
}
