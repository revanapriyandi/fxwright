import type { ReactElement } from 'react';

import { useReport } from '@/api/queries';
import type { InsightAbout } from '@/components/ai/Insight';
import { InsightButton } from '@/components/ai/InsightButton';
import { headline } from '@/components/bot/headline';
import { Choice } from '@/components/Choice';
import { period } from '@/components/panels/period';
import { useStatus } from '@/components/status';
import { t } from '@/lib/i18n';
import { PERIODS } from '@/lib/periods';

import { Controls } from './Controls';
import { Countdown } from './Countdown';
import { Figures } from './Figures';

/** One line that answers: is it fine, and do I need to do anything? */
export function StatusStrip(): ReactElement {
  const status = useStatus();
  const { title, text } = headline(status);
  const days = period.use();
  const report = useReport({ days: Number(days) });
  const about = (): InsightAbout => {
    const { mode, bot, halted, positions, limits, today, week, beat } = status;
    const now = {
      mode,
      bot,
      halted,
      positions,
      limits,
      today,
      week,
      equity: beat.equity,
    };
    return { topic: 'overview', facts: { now, summary: report.data?.summary, days } };
  };
  return (
    <section
      aria-label={t('State of the AI')}
      className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-3 rounded-lg border bg-card px-3 py-2"
    >
      <div className="flex min-w-0 flex-[1.4] basis-60 items-center gap-3">
        <Countdown />
        <div className="grid min-w-0 gap-1" aria-live="polite">
          <h2 className="text-sm leading-tight font-semibold">{title}</h2>
          {text && <p className="text-xs text-muted-foreground">{text}</p>}
          <Controls />
        </div>
      </div>
      {report.data && <Figures report={report.data} />}
      <Choice label={t('Period')} options={PERIODS} value={days} onPick={period.set} />
      <InsightButton title={t('Overview')} about={about} />
    </section>
  );
}
