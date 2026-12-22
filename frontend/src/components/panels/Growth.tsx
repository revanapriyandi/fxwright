import type { ReactElement } from 'react';

import type { Experience } from '@/api/types';
import { type Row, TimeChart } from '@/components/charts/TimeChart';
import { HelpTip } from '@/components/HelpTip';
import { t } from '@/lib/i18n';
import { strategyColor, strategyLabel } from '@/lib/names';

type Round = Experience['growth'][number];

/** The mean over all markets, so that one lucky market does not look like progress. */
function rowOf({ time, rows }: Round): Row {
  const sums = new Map<string, number[]>();
  for (const { strategy, factor } of rows) {
    if (factor !== null) sums.set(strategy, [...(sums.get(strategy) ?? []), factor]);
  }
  const means = [...sums].map(([name, all]): [string, number] => [
    name,
    all.reduce((a, b) => a + b, 0) / all.length,
  ]);
  return { ...Object.fromEntries(means), time } as Row;
}

/** Whether learning makes it better: the result on unseen prices after every round. */
export function Growth({ rounds }: { rounds: Round[] }): ReactElement | null {
  if (rounds.length < 2) return null;
  const names = [...new Set(rounds.flatMap(({ rows }) => rows.map((r) => r.strategy)))];
  const title = t('Progress of learning');
  return (
    <section className="grid gap-2">
      <h3 className="flex items-center gap-1 text-sm font-semibold">
        {title}
        <HelpTip
          about={title}
          text={t(
            'Profit factor on prices the model never saw, after every round of learning. Above 1 it would have earned money. A flat line means that more data did not help.',
          )}
        />
      </h3>
      <TimeChart
        label={title}
        rows={rounds.map(rowOf)}
        series={names.map((name, i) => ({
          key: name,
          name: strategyLabel(name).name,
          color: strategyColor(name, i),
        }))}
        levels={[{ value: 1, text: t('Break-even') }]}
        className="h-44"
      />
    </section>
  );
}
