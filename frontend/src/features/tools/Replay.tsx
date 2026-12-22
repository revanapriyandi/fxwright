import { Rewind } from 'lucide-react';
import { type FormEvent, type ReactElement, useState } from 'react';

import { useJob } from '@/api/mutations';
import type { Backtest } from '@/api/types';
import { ActionButton } from '@/components/ActionButton';
import { FieldLayout } from '@/components/forms/FieldLayout';
import { MoneyInput } from '@/components/forms/MoneyInput';
import { Note } from '@/components/Note';
import { useStatus } from '@/components/status';
import { t } from '@/lib/i18n';

import { JobResult } from './JobResult';
import { ReplayReport } from './ReplayReport';

export function Replay(): ReactElement {
  const { beat } = useStatus();
  const [balance, setBalance] = useState(Math.round(beat.equity ?? 1000));
  const job = useJob<Backtest>('backtest');
  const submit = (event: FormEvent): void => {
    event.preventDefault();
    job.mutate({ balance });
  };
  return (
    <div className="grid content-start gap-4 p-3 text-sm">
      <div className="grid gap-6">
        <Note tone="warn">
          {t('Looks better than reality: the models have already seen these prices.')}
        </Note>
        <form className="flex flex-wrap items-end gap-3" onSubmit={submit}>
          <div className="w-56">
            <FieldLayout label={t('Starting balance')} unit={beat.currency ?? ''}>
              {(control) => (
                <MoneyInput min={1} value={balance} onNumber={setBalance} {...control} />
              )}
            </FieldLayout>
          </div>
          <ActionButton type="submit" busy={job.isPending}>
            <Rewind /> {t('Replay history')}
          </ActionButton>
        </form>
        <JobResult
          name="backtest"
          job={job}
          wait={t(
            'Replaying every bar with the real rules. This can take a few minutes.',
          )}
        >
          {(report) => <ReplayReport report={report} currency={beat.currency ?? ''} />}
        </JobResult>
      </div>
    </div>
  );
}
