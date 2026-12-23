import type { ReactElement } from 'react';

import { useWhatIf } from '@/api/lab';
import type { OtherRule, Results, WhatIf as Found } from '@/api/types';
import { partsOf } from '@/components/ai/connections';
import { Scroll } from '@/components/desk/Scroll';
import { HelpTip } from '@/components/HelpTip';
import { Loaded } from '@/components/Loaded';
import { DataTable } from '@/components/table/DataTable';
import type { Column } from '@/components/table/types';
import { formatNumber, formatR } from '@/lib/format';
import { t } from '@/lib/i18n';
import { strategyLabel } from '@/lib/names';

const told = ({ trades, mean_r }: Results): string =>
  trades ? t('{r} in {n} trades', { r: formatR(mean_r), n: trades }) : t('no trades');

const RULES: Column<OtherRule>[] = [
  {
    title: t('Pause after a trade'),
    cell: (row) => t('{n} hours', { n: row.pause_hours }),
    wide: true,
  },
  {
    title: t('Only when worth its costs'),
    cell: (row) => (row.has_gate ? t('Yes') : t('No')),
  },
  { title: t('Earlier part'), numeric: true, cell: (row) => told(row.earlier) },
  {
    title: t('Latest 30%'),
    help: t('A rule chosen on the earlier part has to work here too.'),
    numeric: true,
    cell: (row) => told(row.later),
  },
];

/** "decider:ab12@claude-1-sonnet" is a reserve that decided. */
function whoIs(who: string): string {
  const [kind, name = ''] = who.split(':');
  if (kind === 'strategy') return strategyLabel(name).name;
  const [, reserve] = name.split('@');
  const role = kind === 'decider' ? t('Decision maker') : kind;
  return reserve ? `${role}, ${partsOf(reserve).model}` : role;
}

const RECORDS: Column<Found['records'][number]>[] = [
  { title: t('Who'), cell: (row) => whoIs(row.who), wide: true },
  {
    title: t('Trades'),
    numeric: true,
    cell: (row) => formatNumber(row.trades, 0),
    sortBy: (row) => row.trades,
  },
  {
    title: t('Per trade'),
    numeric: true,
    cell: (row) => formatR(row.mean_r),
    sortBy: (row) => row.mean_r,
  },
];

const Title = ({ text, help }: { text: string; help: string }): ReactElement => (
  <h2 className="flex items-center gap-1 font-medium">
    {text} <HelpTip about={text} text={help} />
  </h2>
);

/** The same decisions, with other rules around them. */
export function WhatIf(): ReactElement {
  const query = useWhatIf();
  return (
    <Scroll>
      <Loaded query={query}>
        {({ named, needed, rules, records, closed_early: closed }) => (
          <div className="grid gap-6 text-sm">
            <section className="grid gap-2">
              <Title
                text={t('Other rules for the AI')}
                help={t(
                  'What the AI said stays the same. Only what is done with it changes, so no AI is asked again.',
                )}
              />
              {rules.length ? (
                <DataTable
                  caption={t('Other rules for the AI')}
                  columns={RULES}
                  rows={rules}
                  rowKey={(row) => `${row.pause_hours}-${row.has_gate}`}
                />
              ) : (
                <p className="text-muted-foreground">
                  {t(
                    'The AI wanted to trade {n} times so far. From {needed} on, other rules can be compared.',
                    { n: named, needed },
                  )}
                </p>
              )}
            </section>
            <section className="grid gap-2">
              <Title
                text={t('What every proposal became')}
                help={t(
                  'Every proposal is written down and judged by later prices, whether it was traded or not.',
                )}
              />
              {records.length ? (
                <DataTable
                  caption={t('What every proposal became')}
                  columns={RECORDS}
                  rows={records}
                  rowKey={(row) => row.who}
                />
              ) : (
                <p className="text-muted-foreground">
                  {t('No proposal has come to an end yet.')}
                </p>
              )}
            </section>
            {closed.all.trades > 0 && (
              <section className="grid gap-2">
                <Title
                  text={t('Positions the AI closed early')}
                  help={t(
                    'Above zero, keeping them would have been better. The second figure counts only those closed within two bars, while the price had hardly moved.',
                  )}
                />
                <p>
                  {t('Kept, they would have made {all}. Closed in haste: {noise}.', {
                    all: told(closed.all),
                    noise: told(closed.noise),
                  })}
                </p>
              </section>
            )}
          </div>
        )}
      </Loaded>
    </Scroll>
  );
}
