import type { ReactElement } from 'react';

import type { AiBudget, LimitWindow } from '@/api/types';
import { formatMoment, formatNumber, formatPercent, formatTime } from '@/lib/format';
import { t, tx } from '@/lib/i18n';
import { cn } from '@/lib/utils';

const DAY = 1440;
const TIGHT = 80;

const lengthOf = (minutes: number): string =>
  minutes % DAY === 0
    ? t('{n} days', { n: minutes / DAY })
    : t('{n} hours', { n: formatNumber(minutes / 60, 0) });

/** The time alone is enough for today. */
export const whenOf = (time: number): string =>
  time - Date.now() / 1000 < DAY * 60 ? formatTime(time) : formatMoment(time);

function Bar({ minutes, used, resets }: LimitWindow): ReactElement {
  const name = lengthOf(minutes);
  const fill = used >= 100 ? 'bg-down' : used >= TIGHT ? 'bg-warn' : 'bg-primary';
  return (
    <div className="grid gap-1 text-xs">
      <div className="flex justify-between gap-3">
        <span className="text-muted-foreground">{name}</span>
        <span className="text-right tabular-nums">
          {t('{pct} used', { pct: formatPercent(used, 0) })}
          {resets > 0 && (
            <span className="text-muted-foreground">
              {' · '}
              {t('starts again {when}', { when: whenOf(resets) })}
            </span>
          )}
        </span>
      </div>
      <span
        role="meter"
        aria-label={name}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={used}
        className="h-1.5 overflow-hidden rounded-full bg-muted"
      >
        <span
          className={cn('block h-full rounded-full', fill)}
          style={{ width: `${Math.min(used, 100)}%` }}
        />
      </span>
    </div>
  );
}

/** What an AI has left, or why nobody knows. */
export function LimitBars({ budget }: { budget: AiBudget }): ReactElement {
  const { quota, tells, problem, name, console, provider } = budget;
  if (provider === 'ollama') {
    return <p className="text-xs">{t('Runs on your own computer, without a limit.')}</p>;
  }
  if (!quota) {
    return (
      <p className="text-xs text-muted-foreground">
        {tells ? tx(problem) : t('{name} does not tell what is left.', { name })}{' '}
        {console && (
          <a href={console} target="_blank" rel="noreferrer" className="underline">
            {t('Look there')}
          </a>
        )}
      </p>
    );
  }
  return (
    <div className="grid gap-2">
      {quota.left !== null && (
        <p className="text-sm">
          <b className="font-semibold tabular-nums">
            {formatNumber(quota.left)} {quota.currency}
          </b>{' '}
          <span className="text-muted-foreground">{t('left')}</span>
        </p>
      )}
      {quota.windows.map((window) => (
        <Bar key={window.minutes} {...window} />
      ))}
      {quota.left === null && !quota.windows.length && (
        <p className="text-xs text-muted-foreground">{t('No limit is set.')}</p>
      )}
    </div>
  );
}
