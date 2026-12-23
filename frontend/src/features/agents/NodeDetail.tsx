import { ExternalLink } from 'lucide-react';
import type { ReactElement } from 'react';

import type { EventPlan, EvidenceNode, Thought } from '@/api/types/thought';
import { Note } from '@/components/Note';
import { actionName, agentName, KINDS, nodeName, SIDES } from '@/components/team/look';
import { formatMoment, formatPercent, formatPrice } from '@/lib/format';
import { t, tx } from '@/lib/i18n';
import { cn } from '@/lib/utils';

const LABELS: Record<string, string> = {
  chance_buy_wins: t('Chance that a buy wins'),
  chance_sell_wins: t('Chance that a sell wins'),
  chance_needed: t('Chance needed'),
  proven: t('Proven'),
  trades: t('Trades'),
  profit_factor: t('Profit factor'),
  mean_result_in_r: t('Average in R'),
  strength: t('Strength'),
  against_forecast: t('Against the forecast'),
  priced_in: t('Already in the price'),
  hours: t('Matters for, in hours'),
  lots: t('Lots'),
  entry: t('Entry'),
  stop: t('Stop'),
  result: t('Result'),
  action: t('Says'),
  seconds: t('Took, in seconds'),
};

function show(key: string, value: unknown): string {
  if (typeof value === 'boolean') return value ? t('yes') : t('no');
  if (typeof value === 'number') {
    return key.startsWith('chance') ? formatPercent(value * 100) : formatPrice(value);
  }
  if (value === null || value === undefined) return '–';
  return key === 'action' ? actionName(value as string) : tx(value as string);
}

/** What would have to happen before a trade on this event makes sense. */
const Plan = ({ plan }: { plan: EventPlan }): ReactElement => (
  <div className="grid gap-2">
    <div className="grid gap-2 sm:grid-cols-2">
      {plan.scenarios.map(({ if_price_goes, beyond, stop, target }) => (
        <dl key={if_price_goes} className="grid gap-1 rounded-lg border p-2.5 text-xs">
          <dt className="text-sm font-medium">
            {if_price_goes === 'up' ? t('If it rises') : t('If it falls')}
          </dt>
          {[
            [t('Beyond'), beyond],
            [t('Stop'), stop],
            [t('Target'), target],
          ].map(([name, value]) => (
            <dd key={name} className="flex justify-between gap-2">
              <span className="text-muted-foreground">{name}</span>
              <b className="tabular-nums">{formatPrice(value as number)}</b>
            </dd>
          ))}
        </dl>
      ))}
    </div>
    <p className="text-xs text-muted-foreground">
      {t(
        'Only after the first full bar, with a normal spread, and when the trained model or a strategy points the same way.',
      )}
    </p>
  </div>
);

const Values = ({ values }: { values: Record<string, unknown> }): ReactElement => (
  <dl className="grid gap-x-6 text-sm sm:grid-cols-2">
    {Object.entries(values).map(([key, value]) => (
      <div key={key} className="flex justify-between gap-3 border-b py-1.5">
        <dt className="text-muted-foreground">{LABELS[key] ?? key}</dt>
        <dd className="font-medium tabular-nums">{show(key, value)}</dd>
      </div>
    ))}
  </dl>
);

/** One piece of evidence: what it says, where it comes from, and what is wrong with it. */
export function NodeDetail({
  node,
  thought,
}: {
  node: EvidenceNode;
  thought: Thought;
}): ReactElement {
  const { Icon, name: kind } = KINDS[node.kind];
  const side = SIDES[node.side];
  const wrong = thought.problems.filter(({ about }) => about === node.id);
  const when = node.time ? Date.parse(node.time) / 1000 : NaN;
  return (
    <section aria-label={nodeName(node)} className="grid gap-3 rounded-xl border p-3">
      <header className="flex items-start gap-2.5">
        <Icon aria-hidden className={cn('mt-0.5 size-5 shrink-0', side.text)} />
        <div className="min-w-0 flex-1">
          <h3 className="text-sm font-semibold">{nodeName(node)}</h3>
          <p className="text-xs text-muted-foreground">
            {kind}, <span className={side.text}>{side.name}</span>
            {Number.isFinite(when) && `, ${formatMoment(when)}`}
          </p>
        </div>
      </header>
      {wrong.map(({ kind: id, text }) => (
        <Note key={id} tone="warn">
          {tx(text)}
        </Note>
      ))}
      {node.text && node.kind !== 'check' && (
        <p className="text-sm leading-relaxed">{tx(agentName(node.text))}</p>
      )}
      {node.values && <Values values={node.values} />}
      {node.plan && <Plan plan={node.plan} />}
      {node.link && (
        <a
          href={node.link}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-1.5 text-sm text-primary hover:underline"
        >
          <ExternalLink aria-hidden className="size-4" />
          {node.source}
        </a>
      )}
    </section>
  );
}
