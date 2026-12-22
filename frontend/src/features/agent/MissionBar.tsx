import { AlarmClock, Medal, Pencil, Play } from 'lucide-react';
import type { ReactElement } from 'react';
import { Link } from 'react-router';

import type { AgentPermission, AgentState } from '@/api/types';
import { Note } from '@/components/Note';
import { Button } from '@/components/ui/button';
import { formatR, formatTime } from '@/lib/format';
import { t, tx } from '@/lib/i18n';

import { PermissionPicker } from './PermissionPicker';

const recordOf = ({ trades, won, mean_r }: AgentState['record']): string =>
  mean_r === null
    ? t('No trades of its own yet.')
    : t('{n} trades, {won} won, {r} on average', { n: trades, won, r: formatR(mean_r) });

const scheduleOf = ({ next_wake }: AgentState): string => {
  if (!next_wake) return t('It decides at the close of every bar.');
  return t('Next look at {time}.', { time: formatTime(next_wake) });
};

/** What the agent works on when nobody talks to it, and what it noted down. */
export function MissionBar({
  state,
  onWake,
  onPermit,
}: {
  state: AgentState;
  onWake: () => void;
  onPermit: (permission: AgentPermission) => void;
}): ReactElement {
  const { mission, notes, busy, held, record } = state;
  return (
    <section
      aria-label={t('Mission')}
      className="grid gap-2 border-b bg-muted/30 p-3 text-xs"
    >
      {mission && <p className="line-clamp-3 text-sm">{mission}</p>}
      {held && <Note tone="warn">{tx(held)}</Note>}
      <p className="flex items-center gap-1.5 text-muted-foreground">
        <Medal aria-hidden className="size-3.5 shrink-0" /> {recordOf(record)}
      </p>
      <p className="flex items-center gap-1.5 text-muted-foreground">
        <AlarmClock aria-hidden className="size-3.5 shrink-0" /> {scheduleOf(state)}
      </p>
      {notes && (
        <details>
          <summary className="cursor-pointer text-muted-foreground">
            {t('Its notes')}
          </summary>
          <p className="max-h-40 overflow-y-auto pt-1 whitespace-pre-line">{notes}</p>
        </details>
      )}
      <div className="flex flex-wrap gap-2">
        <PermissionPicker value={state.permission} onPick={onPermit} />
        {mission && (
          <Button size="xs" disabled={busy} onClick={onWake}>
            <Play /> {t('Work now')}
          </Button>
        )}
        <Button asChild size="xs" variant="outline">
          <Link to="/settings/ai/decision">
            <Pencil /> {mission ? t('Change the mission') : t('Give it a mission')}
          </Link>
        </Button>
      </div>
    </section>
  );
}
