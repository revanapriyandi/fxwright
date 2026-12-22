import { Send } from 'lucide-react';
import type { ReactElement } from 'react';

import { useJob } from '@/api/mutations';
import type { Check } from '@/api/types';
import { ActionButton } from '@/components/ActionButton';
import { CheckList } from '@/components/CheckList';
import { useStatus } from '@/components/status';
import { t } from '@/lib/i18n';

import { JobResult } from './JobResult';

/** Proves that orders reach the broker. The server refuses it for real money. */
export function TestOrder(): ReactElement {
  const job = useJob<Check[]>('trial');
  const { mode, bot } = useStatus();
  return (
    <div className="grid gap-4 p-3 text-sm">
      <p className="text-muted-foreground">
        {t('Opens and closes the smallest trade in the demo account. Stop the AI first.')}
      </p>
      <ActionButton
        className="justify-self-start"
        busy={job.isPending}
        disabled={mode !== 'demo' || bot.running}
        onClick={() => job.mutate({})}
      >
        <Send /> {t('Send a test order')}
      </ActionButton>
      <JobResult name="trial" job={job} wait={t('Waiting for the broker')}>
        {(checks) => <CheckList checks={checks} />}
      </JobResult>
    </div>
  );
}
