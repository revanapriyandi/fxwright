import { Pencil } from 'lucide-react';
import type { ReactElement } from 'react';

import type { AgentRecord } from '@/api/types/team';
import { StatusBadge, type Tone } from '@/components/StatusBadge';
import { actionName, agentName, ROLES } from '@/components/team/look';
import { Button } from '@/components/ui/button';
import { formatPercent, formatR } from '@/lib/format';
import { t, tx } from '@/lib/i18n';
import { cn } from '@/lib/utils';

function standingOf(agent: AgentRecord): [Tone, string] {
  const { enabled, role, say, standing } = agent;
  if (!enabled) return ['off', t('Switched off')];
  if (role === 'research') return ['good', t('Works')];
  if (role === 'decide') return ['good', t('Decides')];
  if (standing.muted) return ['bad', t('Its doubts were wrong')];
  if (standing.counts) return ['good', t('Counts')];
  if (say === 'shadow') return ['off', t('Only watches')];
  return [
    'off',
    t('On trial, {n} of {all}', { n: standing.doubted, all: standing.doubts_needed }),
  ];
}

function lastOf({ last }: AgentRecord): string {
  if (!last) return t('Has not spoken yet');
  if (!last.answer) return tx(last.problem);
  const { action, reason, findings } = last.answer;
  if (findings) return t('{n} findings', { n: findings.length });
  return `${actionName(action ?? 'none')}. ${reason ?? ''}`;
}

const AGAINST_GUESSING: Record<AgentRecord['leans']['against_guessing'], string> = {
  better: t('better than guessing'),
  worse: t('worse than guessing'),
  unclear: t('no different from guessing so far'),
  'too few': t('too early to tell'),
};

/** Where it thinks the price goes first is judged even while it waits. */
function Leans({ leans }: Pick<AgentRecord, 'leans'>): ReactElement {
  const { judged, right, markets, named_on_average: named, against_guessing } = leans;
  return (
    <p className="leading-relaxed text-muted-foreground">
      {judged === 0
        ? t('Direction: nothing judged yet')
        : t('Direction: right {n} of {all} times ({pct}), {verdict}', {
            n: right,
            all: judged,
            pct: formatPercent((right / judged) * 100),
            verdict: AGAINST_GUESSING[against_guessing],
          })}
      {markets > 1 && ` · ${t('from {n} markets', { n: markets })}`}
      {named !== null &&
        ` · ${t('it was {pct} sure on average', { pct: formatPercent(named * 100) })}`}
    </p>
  );
}

const Figure = ({ name, value }: { name: string; value: string }): ReactElement => (
  <div>
    <dt className="text-muted-foreground">{name}</dt>
    <dd className="text-sm font-semibold tabular-nums">{value}</dd>
  </div>
);

interface Props {
  agent: AgentRecord;
  onEdit: () => void;
}

/** One agent: how far it counts, what it said last, and how it did. */
export function AgentCard({ agent, onEdit }: Props): ReactElement {
  const { Icon, name } = ROLES[agent.role];
  const [tone, text] = standingOf(agent);
  return (
    <li
      className={cn(
        'grid gap-2.5 rounded-xl border bg-background p-3 text-xs',
        !agent.enabled && 'opacity-60',
      )}
    >
      <div className="flex items-center gap-2.5">
        <span className="grid size-9 shrink-0 place-items-center rounded-lg border text-primary">
          <Icon aria-hidden className="size-5" />
        </span>
        <span className="grid min-w-0 flex-1 leading-tight">
          <b className="truncate text-sm font-medium">{agentName(agent.name)}</b>
          <span className="truncate text-muted-foreground">{name}</span>
        </span>
        <StatusBadge tone={tone} text={text} />
        <Button
          size="icon-sm"
          variant="ghost"
          aria-label={t('Change {name}', { name: agentName(agent.name) })}
          onClick={onEdit}
        >
          <Pencil />
        </Button>
      </div>
      <p className="line-clamp-2 leading-relaxed text-muted-foreground">
        {lastOf(agent)}
      </p>
      {agent.role !== 'research' && (
        <dl className="grid grid-cols-3 gap-2 border-t pt-2">
          <Figure name={t('Asked')} value={String(agent.asked)} />
          <Figure
            name={t('Won')}
            value={agent.trades ? formatPercent((agent.won / agent.trades) * 100) : '–'}
          />
          <Figure
            name={t('Per trade')}
            value={agent.mean_r === null ? '–' : formatR(agent.mean_r)}
          />
        </dl>
      )}
      {agent.role !== 'research' && <Leans leans={agent.leans} />}
      {agent.reserves.map(({ name: other, leans }) => (
        <div key={other} className="border-t pt-2">
          <p className="font-medium">{t('Stands in: {name}', { name: other })}</p>
          <Leans leans={leans} />
        </div>
      ))}
    </li>
  );
}
