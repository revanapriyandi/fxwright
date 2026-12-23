import { Plus, ShieldCheck, Zap } from 'lucide-react';
import type { ReactElement } from 'react';

import { useTeam } from '@/api/team';
import type { TeamOverview } from '@/api/types/team';
import { Scroll } from '@/components/desk/Scroll';
import { HelpTip } from '@/components/HelpTip';
import { Loaded } from '@/components/Loaded';
import { Note } from '@/components/Note';
import { Button } from '@/components/ui/button';
import { formatPercent } from '@/lib/format';
import { t } from '@/lib/i18n';

import { AgentCard } from './AgentCard';
import { MOST_AGENTS, useMemberDialog } from './useMemberDialog';

const CODE = [
  {
    Icon: ShieldCheck,
    name: t('Risk guard'),
    text: t('Code. No agent can pass or change the limits.'),
  },
  {
    Icon: Zap,
    name: t('Executor'),
    text: t('Code. Sends each order once and compares it with the broker.'),
  },
];

const Code = (): ReactElement => (
  <ul className="grid gap-2 sm:grid-cols-2">
    {CODE.map(({ Icon, name, text }) => (
      <li
        key={name}
        className="flex items-center gap-2.5 rounded-xl border border-dashed p-3 text-xs"
      >
        <Icon aria-hidden className="size-5 shrink-0 text-muted-foreground" />
        <span className="grid leading-snug">
          <b className="text-sm font-medium">{name}</b>
          <span className="text-muted-foreground">{text}</span>
        </span>
      </li>
    ))}
  </ul>
);

function State({ team }: { team: TeamOverview }): ReactElement | null {
  if (team.benched_since) {
    return (
      <Note tone="warn">
        {t(
          'The AI lost clearly and rests. It thinks along until its views are good again; meanwhile only proven strategies trade.',
        )}
      </Note>
    );
  }
  if (team.size < 1) {
    return (
      <Note tone="warn">
        {t('Trades are at {pct} of the normal size after losses.', {
          pct: formatPercent(team.size * 100),
        })}
      </Note>
    );
  }
  return null;
}

/** Who is on the team, how far each one counts, and how it did so far. */
export function TeamPanel(): ReactElement {
  const team = useTeam();
  const { dialog, edit, add } = useMemberDialog(team.data?.members ?? []);
  return (
    <Scroll className="grid grid-cols-[minmax(0,1fr)] content-start gap-3">
      <div className="flex items-center gap-1">
        <h2 className="text-sm font-semibold">{t('The team')}</h2>
        <HelpTip
          about={t('The team')}
          text={t(
            'Every agent answers at the same moment, and each answer is judged by the prices that follow, also when nothing was traded. An agent of your own starts on trial: it counts once its doubts have proved right.',
          )}
        />
        <Button
          size="sm"
          className="ml-auto"
          disabled={(team.data?.members.length ?? 0) >= MOST_AGENTS}
          onClick={add}
        >
          <Plus /> {t('New agent')}
        </Button>
      </div>
      <Loaded query={team}>
        {(data) => (
          <>
            <State team={data} />
            <ul className="grid gap-2 [grid-template-columns:repeat(auto-fill,minmax(min(100%,17rem),1fr))]">
              {data.members.map((agent) => (
                <AgentCard key={agent.id} agent={agent} onEdit={() => edit(agent)} />
              ))}
            </ul>
            <Code />
          </>
        )}
      </Loaded>
      {dialog}
    </Scroll>
  );
}
