import type { ReactElement } from 'react';

import type { AiConnection } from '@/api/types';
import { AiBoard } from '@/components/ai/AiBoard';
import { isReady } from '@/components/ai/connections';
import { t } from '@/lib/i18n';

import type { Setup } from '../types';

const listOf = ({ draft }: Setup): AiConnection[] =>
  (draft.values.ai as { connections: AiConnection[] }).connections;

export const AiStep = ({ setup }: { setup: Setup }): ReactElement => (
  <>
    <AiBoard draft={setup.draft} settings={setup.settings} />
    {!listOf(setup).length && (
      <p className="text-sm text-muted-foreground">
        {t('Without an AI, fixed strategies decide.')}
      </p>
    )}
  </>
);

export function aiProblem(setup: Setup): string | null {
  const { draft, settings } = setup;
  const isOpen = listOf(setup).some((one) => {
    const provider = settings.ai.find(({ id }) => id === one.provider);
    return !one.model || !provider || !isReady(one, provider, draft);
  });
  return isOpen ? t('One AI is not finished yet. Complete it, or remove it.') : null;
}
