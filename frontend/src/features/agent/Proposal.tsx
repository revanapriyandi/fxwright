import { Check, X } from 'lucide-react';
import type { ReactElement } from 'react';

import type { AgentStep } from '@/api/types';
import { Definitions } from '@/components/Definitions';
import { StatusBadge, type Tone } from '@/components/StatusBadge';
import { RiskLine } from '@/components/trade/RiskLine';
import { Button } from '@/components/ui/button';
import { formatPercent } from '@/lib/format';
import { t, tx } from '@/lib/i18n';

import { detailsOf, titleOf } from './proposals';

const STATES: Record<AgentStep['state'], [Tone, string]> = {
  working: ['off', t('Checking')],
  waiting: ['warn', t('Waiting for you')],
  done: ['good', t('Done')],
  declined: ['off', t('Declined')],
  failed: ['bad', t('Not possible')],
};

interface Props {
  step: AgentStep;
  onAnswer: (id: string, yes: boolean) => void;
}

/** Something the agent wants to do. Nothing happens before the owner's click. */
export function Proposal({ step, onAnswer }: Props): ReactElement {
  const [tone, state] = STATES[step.state];
  const reason = typeof step.input.reason === 'string' ? step.input.reason : '';
  const isWaiting = step.state === 'waiting';
  const fits = step.check?.reason_fits;
  return (
    <section
      aria-label={titleOf(step)}
      className="grid gap-3 rounded-lg border border-primary/40 bg-card p-3"
    >
      <div className="flex items-start justify-between gap-2">
        <b className="text-sm">{titleOf(step)}</b>
        <StatusBadge tone={tone} text={state} />
      </div>
      {reason && <p className="text-xs text-muted-foreground">{reason}</p>}
      <Definitions items={detailsOf(step)} />
      {step.check && <RiskLine check={step.check} />}
      {typeof fits === 'number' && (
        <p className="text-xs text-muted-foreground">
          {t('Jev: {share} sure that the reason agrees with the chart.', {
            share: formatPercent(fits * 100, 0),
          })}
        </p>
      )}
      {step.text && <p className="text-xs text-down">{tx(step.text)}</p>}
      {isWaiting && (
        <div className="flex gap-2">
          <Button size="sm" onClick={() => onAnswer(step.id, true)}>
            <Check /> {t('Approve')}
          </Button>
          <Button size="sm" variant="outline" onClick={() => onAnswer(step.id, false)}>
            <X /> {t('Decline')}
          </Button>
        </div>
      )}
    </section>
  );
}
