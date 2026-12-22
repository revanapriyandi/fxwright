import type { ReactElement, ReactNode } from 'react';
import { Link } from 'react-router';

import type { Report } from '@/api/types';
import { AnimatedNumber } from '@/components/AnimatedNumber';
import { Sparkline } from '@/components/charts/Sparkline';
import { Gain } from '@/components/Gain';
import { SplitBar } from '@/components/SplitBar';
import { Stat } from '@/components/Stat';
import { useStatus } from '@/components/status';
import { formatChange, formatGain, formatNumber, formatPercent } from '@/lib/format';
import { t } from '@/lib/i18n';
import { runningTotal } from '@/lib/runningTotal';

interface FigureProps {
  name: string;
  value: ReactNode;
  note?: ReactNode;
  /** A small picture beside the number. */
  children?: ReactNode;
}

const Figure = ({ name, value, note, children }: FigureProps): ReactElement => (
  <div className="@container min-w-0 flex-1 basis-32 sm:border-l sm:pl-2">
    <Link
      to="/performance"
      title={t('Open the performance')}
      className="flex items-center gap-4 rounded-md px-2 py-1 outline-none hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring"
    >
      <Stat
        name={name}
        value={value}
        note={note}
        className="min-w-0 gap-0 whitespace-nowrap *:truncate"
      />
      <div className="hidden min-w-24 flex-1 @3xs:block">{children}</div>
    </Link>
  </div>
);

/** Result, hit rate and profit factor of the chosen period. */
export function Figures({ report }: { report: Report }): ReactElement {
  const { currency = '' } = useStatus().beat;
  const { summary, previous, start_equity: start, days } = report;
  const { pnl, trades, win_rate, profit_factor, average_win } = summary;
  const wins = Math.round((win_rate ?? 0) * trades);
  const won = (average_win ?? 0) * wins;
  const share = start ? (pnl / start) * 100 : null;
  const earlier = previous?.win_rate;
  return (
    <>
      <Figure
        name={t('Result of the period')}
        value={<AnimatedNumber value={pnl} format={(v) => formatGain(v, currency)} />}
        note={
          share === null ? undefined : <Gain value={share} text={formatChange(share)} />
        }
      >
        <Sparkline
          values={[0, ...runningTotal(days.map((day) => day.pnl))]}
          className="h-9 w-full max-w-40"
        />
      </Figure>
      <Figure
        name={t('Winning trades')}
        value={formatPercent((win_rate ?? NaN) * 100, 0)}
        note={
          typeof earlier === 'number'
            ? t('before: {value}', { value: formatPercent(earlier * 100, 0) })
            : undefined
        }
      >
        <SplitBar
          left={wins}
          right={trades - wins}
          leftText={t('{n} won', { n: wins })}
          rightText={t('{n} lost', { n: trades - wins })}
        />
      </Figure>
      <Figure name={t('Profit factor')} value={formatNumber(profit_factor)}>
        <SplitBar
          left={won}
          right={won - pnl}
          leftText={formatGain(won)}
          rightText={formatGain(pnl - won)}
        />
      </Figure>
    </>
  );
}
