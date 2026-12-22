import { motion } from 'motion/react';
import type { ReactElement } from 'react';
import { Link } from 'react-router';

import type { LimitName } from '@/api/types';
import { Scroll } from '@/components/desk/Scroll';
import { useStatus } from '@/components/status';
import { formatNumber, formatPercent } from '@/lib/format';
import { t } from '@/lib/i18n';
import { cn } from '@/lib/utils';

const count = (value: number): string => formatNumber(value, 0);

interface Row {
  id: LimitName;
  name: string;
  format: (value: number) => string;
  /** Reaching it means money was lost, not merely that the day is full. */
  isLoss: boolean;
}

const ROWS: Row[] = [
  { id: 'daily_loss', name: t('Lost today'), format: formatPercent, isLoss: true },
  {
    id: 'drawdown',
    name: t('Below the highest equity'),
    format: formatPercent,
    isLoss: true,
  },
  { id: 'losses', name: t('Losing trades today'), format: count, isLoss: true },
  { id: 'trades', name: t('Trades today'), format: count, isLoss: false },
  { id: 'positions', name: t('Open positions'), format: count, isLoss: false },
];

function colorOf(share: number, isLoss: boolean): string {
  if (share >= 1 && isLoss) return 'bg-down';
  return share >= 0.7 ? 'bg-warn' : 'bg-primary';
}

function Limit({
  row,
  used,
  limit,
}: {
  row: Row;
  used: number;
  limit: number;
}): ReactElement {
  const share = Math.min(Math.max(used / limit, 0), 1);
  const text = t('{used} of {limit}', {
    used: row.format(used),
    limit: row.format(limit),
  });
  return (
    <Link
      to="/settings/risk"
      title={t('Change the limits')}
      className="grid gap-1 rounded-md px-2 py-1.5 text-xs outline-none hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring"
    >
      <div className="flex justify-between gap-3">
        <span className="text-muted-foreground">{row.name}</span>
        <b className="font-medium whitespace-nowrap">{text}</b>
      </div>
      <div
        role="meter"
        aria-label={row.name}
        aria-valuemin={0}
        aria-valuemax={limit}
        aria-valuenow={Math.min(used, limit)}
        aria-valuetext={text}
        className="h-1.5 overflow-hidden rounded-full bg-muted"
      >
        <motion.div
          className={cn('h-full rounded-full', colorOf(share, row.isLoss))}
          initial={{ width: 0 }}
          animate={{ width: `${share * 100}%` }}
          transition={{ duration: 0.6, ease: 'easeOut' }}
        />
      </div>
    </Link>
  );
}

/** How much of today's safety limits is used up. */
export function LimitsPanel(): ReactElement {
  const { limits } = useStatus();
  if (!limits) {
    return (
      <p className="p-3 text-sm text-muted-foreground">
        {t('The limits appear once the AI has read your account.')}
      </p>
    );
  }
  return (
    <Scroll className="grid content-start gap-1 px-1">
      {ROWS.map((row) => {
        const [used, limit] = limits[row.id];
        return <Limit key={row.id} row={row} used={used} limit={limit} />;
      })}
    </Scroll>
  );
}
