import type { ReactElement } from 'react';

import type { Check } from '@/api/types';
import { t, tx } from '@/lib/i18n';

import { StatusBadge } from './StatusBadge';

function Verdict({ ok }: { ok: boolean | null }): ReactElement {
  if (ok === null) return <StatusBadge tone="off" text={t('Skipped')} />;
  return ok ? (
    <StatusBadge tone="good" text={t('Fine')} />
  ) : (
    <StatusBadge tone="bad" text={t('Problem')} />
  );
}

export const CheckList = ({ checks }: { checks: Check[] }): ReactElement => (
  <ul className="divide-y text-sm">
    {checks.map((check) => (
      <li key={check.text} className="flex flex-wrap items-center gap-3 py-3">
        <Verdict ok={check.ok} />
        <span>{tx(check.text)}</span>
      </li>
    ))}
  </ul>
);
