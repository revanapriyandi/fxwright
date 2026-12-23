import { RotateCw, ListChecks } from 'lucide-react';
import type { ReactElement } from 'react';

import { ActionButton } from '@/components/ActionButton';
import { Loading } from '@/components/Loading';
import { Note } from '@/components/Note';
import { Skeleton } from '@/components/ui/skeleton';
import { t, tx } from '@/lib/i18n';

import { Block } from '../Block';
import { Limits } from '../Limits';
import { FollowUp } from './FollowUp';
import { Proposal } from './Proposal';
import type { Setup } from '../types';

const Waiting = ({ hasAi }: { hasAi: boolean }): ReactElement => (
  <Block Icon={ListChecks} title={t('Your plan')}>
    <Loading
      text={
        hasAi
          ? t('The AI is working on it. This can take a minute.')
          : t('Comparing the costs of your markets')
      }
    />
    <Skeleton className="h-16" />
    <div className="grid gap-4 md:grid-cols-2">
      <Skeleton className="h-28" />
      <Skeleton className="h-28" />
    </div>
  </Block>
);

/** What the AI worked out from the answers and the account. */
export function PlanStep({ setup }: { setup: Setup }): ReactElement {
  const { plan, isBusy, error, make, hasAi } = setup.planning;
  if (isBusy) return <Waiting hasAi={hasAi} />;
  if (error || !plan) {
    return (
      <Block Icon={ListChecks} title={t('No plan yet')}>
        {error && <Note tone="bad">{tx(error.message)}</Note>}
        <div className="flex flex-wrap gap-2">
          {hasAi && (
            <ActionButton onClick={() => make(true)}>
              <RotateCw /> {t('Try again')}
            </ActionButton>
          )}
          <ActionButton variant="outline" onClick={() => make(false)}>
            {t('Plan with fixed rules')}
          </ActionButton>
        </div>
      </Block>
    );
  }
  return (
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_21rem]">
      <div className="grid gap-4">
        {plan.questions.length > 0 && (
          <FollowUp setup={setup} questions={plan.questions} />
        )}
        <Proposal setup={setup} plan={plan} />
      </div>
      <div className="lg:sticky lg:top-20">
        <Limits setup={setup} />
      </div>
    </div>
  );
}
