import { motion } from 'motion/react';
import type { ReactElement } from 'react';

import { formatPercent } from '@/lib/format';
import { t } from '@/lib/i18n';
import { cn } from '@/lib/utils';

interface Props {
  buy: number;
  sell: number;
  /** The chance a trade needs before the bot acts. */
  threshold: number;
}

/** The scale ends a little above the threshold, where the decision is made. */
const scaleEnd = ({ buy, sell, threshold }: Props): number =>
  Math.max(buy, sell, threshold) * 1.15;

function Row({
  name,
  value,
  need,
  end,
}: {
  name: string;
  value: number;
  need: number;
  end: number;
}) {
  const isEnough = value >= need;
  return (
    <div className="grid grid-cols-[2.5rem_minmax(0,1fr)_3rem] items-center gap-3 text-xs">
      <span className="text-muted-foreground">{name}</span>
      <span className="relative h-2 rounded-full bg-muted">
        <motion.span
          className={cn(
            'absolute inset-y-0 left-0 rounded-full',
            isEnough ? 'bg-primary' : 'bg-muted-foreground/60',
          )}
          initial={{ width: 0 }}
          animate={{ width: `${(value / end) * 100}%` }}
          transition={{ duration: 0.6, ease: 'easeOut' }}
        />
        <span
          className="absolute -inset-y-1 w-0.5 rounded bg-foreground"
          style={{ left: `${(need / end) * 100}%` }}
        />
      </span>
      <b className="text-right font-medium">{formatPercent(value * 100)}</b>
    </div>
  );
}

/** How close the AI model is to a trade. The mark on each bar is the chance it needs. */
export function SignalBars(props: Props): ReactElement {
  const { buy, sell, threshold } = props;
  const end = scaleEnd(props);
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-2">
      <Row name={t('Buy')} value={buy} need={threshold} end={end} />
      <Row name={t('Sell')} value={sell} need={threshold} end={end} />
      <p className="text-xs text-muted-foreground">
        {t('Needs {n}', { n: formatPercent(threshold * 100) })}
      </p>
    </div>
  );
}
