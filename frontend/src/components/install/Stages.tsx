import { PackageOpen } from 'lucide-react';
import type { ReactElement } from 'react';

import { CheckList } from '@/components/CheckList';
import { Note } from '@/components/Note';
import { type Step, Working } from '@/components/Working';

import type { Install } from './useInstall';

function stepsOf({ done, current, plan }: Install): Step[] {
  return plan.map((text) => ({
    text,
    Icon: PackageOpen,
    state: done.includes(text) ? 'done' : text === current ? 'doing' : 'waiting',
  }));
}

/** What the installation is doing, or what went wrong. */
export function Stages(install: Install): ReactElement {
  const { busy, checks, error } = install;
  return (
    <div aria-live="polite" className="grid gap-3 text-sm empty:hidden">
      {busy && <Working steps={stepsOf(install)} />}
      {checks && <CheckList checks={checks} />}
      {error && <Note tone="bad">{error}</Note>}
    </div>
  );
}
