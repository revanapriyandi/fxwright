import { Stethoscope } from 'lucide-react';
import type { ReactElement } from 'react';

import { useJob } from '@/api/mutations';
import type { Check as CheckRow } from '@/api/types';
import { ActionButton } from '@/components/ActionButton';
import { CheckList } from '@/components/CheckList';
import { Note } from '@/components/Note';
import { t } from '@/lib/i18n';

import { JobResult } from './JobResult';

function Verdict({ checks }: { checks: CheckRow[] }): ReactElement {
  const bad = checks.filter((check) => check.ok === false).length;
  if (!bad) return <Note tone="good">{t('Everything is ready.')}</Note>;
  return (
    <Note tone="bad">
      {t('Needs attention before the AI can trade: {n}.', { n: bad })}
    </Note>
  );
}

export function Check(): ReactElement {
  const job = useJob<CheckRow[]>('doctor');
  return (
    <div className="grid content-start gap-4 p-3 text-sm">
      <div className="grid gap-5">
        <ActionButton
          className="justify-self-start"
          busy={job.isPending}
          onClick={() => job.mutate({})}
        >
          <Stethoscope /> {t('Run the check')}
        </ActionButton>
        <JobResult name="doctor" job={job} wait={t('Asking the broker')}>
          {(checks) => (
            <div className="grid gap-3">
              <Verdict checks={checks} />
              <CheckList checks={checks} />
            </div>
          )}
        </JobResult>
      </div>
    </div>
  );
}
