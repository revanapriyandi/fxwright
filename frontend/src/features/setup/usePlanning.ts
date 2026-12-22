import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';

import { post } from '@/api/client';
import type { AiConnection, Probe, TradingPlan } from '@/api/types';
import type { Draft } from '@/components/forms/useDraft';
import { lang } from '@/lib/i18n';

import type { About } from './about';

export interface Planning {
  plan: TradingPlan | undefined;
  isBusy: boolean;
  error: Error | null;
  /** Asks the AI, or follows fixed rules when there is none. */
  make: (withAi: boolean, about?: About) => void;
  hasAi: boolean;
  /** The rules for the playbook, as edited by the owner. */
  rules: string;
  setRules: (rules: string) => void;
}

/** What the AI proposed goes straight into the draft, where it can still be changed. */
function apply({ values, set }: Draft, plan: TradingPlan, about: About): void {
  set(
    'markets',
    plan.markets.map(({ symbol, timeframe, strategies }) => ({
      symbol,
      timeframe,
      strategies,
    })),
  );
  set('risk', { ...(values.risk as object), ...plan.risk });
  set('agent', {
    ...(values.agent as object),
    permission: about.permission,
    mission: plan.mission,
    wake_minutes: plan.wake_minutes,
  });
}

export function usePlanning(draft: Draft, probe: Probe | null, about: About): Planning {
  const [rules, setRules] = useState('');
  const { connections } = draft.values.ai as { connections: AiConnection[] };
  const { mutate, data, isPending, error } = useMutation({
    mutationFn: ({ withAi, told }: { withAi: boolean; told: About }) =>
      post<TradingPlan>('plan', {
        ai: withAi,
        language: lang,
        config: draft.values,
        secrets: draft.secrets,
        account: probe ?? {},
        about: {
          ...told,
          interests: told.interests.join(', ') || 'no preference',
          answers: JSON.stringify(told.answers),
          answered: Object.keys(told.answers).length ? 'yes' : '',
        },
      }),
    onSuccess: (plan, { told }) => {
      apply(draft, plan, told);
      setRules(plan.rules);
    },
  });
  return {
    plan: isPending ? undefined : data,
    isBusy: isPending,
    error,
    make: (withAi, told = about) => mutate({ withAi, told }),
    hasAi: connections.some(({ enabled }) => enabled),
    rules,
    setRules,
  };
}
