import { BellRing, MessagesSquare } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { type ReactElement, useEffect, useState } from 'react';

import { isActive, useTeam, useTeamLive } from '@/api/team';
import type { FeedLine, Member, Round, TalkLine } from '@/api/types/team';
import { Scroll } from '@/components/desk/Scroll';
import { Loaded } from '@/components/Loaded';
import { Nothing } from '@/components/Nothing';
import { OutcomeBadge } from '@/components/OutcomeBadge';
import { agentName, ROLES } from '@/components/team/look';
import { Pipeline } from '@/components/team/Pipeline';
import { formatNumber, formatPrice, formatTime } from '@/lib/format';
import { t, tx } from '@/lib/i18n';
import { cn } from '@/lib/utils';

import { OWNER } from './room/conversation';

const WHY: Record<string, string> = {
  bar: t('a bar has closed'),
  asked: t('asked to decide now'),
  jump: t('the price jumped'),
  owner: t('you traded by hand'),
  level: t('a price it waits for was reached'),
  news: t('news that matters came in'),
  look: t('a look between two bars'),
};

/** Seconds since the round began, counted here so that it moves evenly. */
function useSeconds({ started, ended }: Round): number {
  const [now, setNow] = useState(() => Date.now() / 1000);
  useEffect(() => {
    if (ended !== null) return;
    const timer = setInterval(() => setNow(Date.now() / 1000), 500);
    return () => clearInterval(timer);
  }, [ended]);
  return Math.max((ended ?? now) - started, 0);
}

/** The prices the team waits for, so nobody has to guess when it looks again. */
function Wake({ wake = [0, 0] }: Pick<Round, 'wake'>): ReactElement | null {
  const [below, above] = wake;
  if (!below && !above) return null;
  return (
    <p className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t pt-2 text-xs text-muted-foreground">
      <BellRing aria-hidden className="size-3.5 text-primary" />
      {t('Looks again at')}
      {above > 0 && <span className="tabular-nums">{`↑ ${formatPrice(above)}`}</span>}
      {below > 0 && <span className="tabular-nums">{`↓ ${formatPrice(below)}`}</span>}
    </p>
  );
}

function RoundCard({ symbol, round }: { symbol: string; round: Round }): ReactElement {
  const seconds = useSeconds(round);
  return (
    <li
      className={cn(
        'grid grid-cols-[minmax(0,1fr)] gap-3 rounded-xl border bg-background p-3',
        round.ended === null && 'border-primary/60',
      )}
    >
      <p className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
        <b className="text-sm font-semibold text-foreground">{symbol}</b>
        {WHY[round.why]}
        <span className="ml-auto tabular-nums">
          {t('{n} s', { n: formatNumber(seconds, 0) })}
        </span>
        {round.result && <OutcomeBadge value={round.result} />}
      </p>
      <Pipeline steps={round.steps} />
      <Wake wake={round.wake} />
    </li>
  );
}

/** What an agent said, as in a conversation. */
function Line({ line }: { line: FeedLine }): ReactElement {
  const { Icon, name } = ROLES[line.role];
  return (
    <motion.li
      layout="position"
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      className="grid grid-cols-[1.75rem_minmax(0,1fr)] gap-2.5"
    >
      <span
        className={cn(
          'grid size-7 place-items-center rounded-lg border bg-background text-primary',
          line.state === 'failed' && 'text-warn',
        )}
      >
        <Icon aria-hidden className="size-4" />
      </span>
      <div className="min-w-0 text-sm">
        <p className="flex flex-wrap items-baseline gap-x-2 text-xs text-muted-foreground">
          <b className="text-sm font-medium text-foreground">{agentName(line.name)}</b>
          {name}
          <span className="ml-auto tabular-nums">
            {line.symbol} {formatTime(line.time)}
          </span>
        </p>
        <p className="mt-0.5 leading-relaxed">
          {line.text.split('; ').map(tx).join('; ')}
        </p>
      </div>
    </motion.li>
  );
}

/** Decisions and conversation in one, the latest first. */
function together(
  feed: FeedLine[],
  talk: TalkLine[],
  members: Map<string, Member>,
): FeedLine[] {
  const said = talk.map(({ who, ...line }): FeedLine => {
    const member = members.get(who);
    const isOwner = who === OWNER;
    return {
      ...line,
      id: who,
      name: isOwner ? t('You') : (member?.name ?? who),
      role: isOwner ? 'owner' : (member?.role ?? 'second'),
      state: 'done',
    };
  });
  return [...feed, ...said].sort((a, b) => b.time - a.time);
}

/** The agents at work: who is busy, and what each of them says. */
export function LivePanel(): ReactElement {
  const live = useTeamLive();
  const { data: team } = useTeam();
  const isBusy = isActive(live.data);
  const names = new Map(team?.members.map((one) => [one.id, one]));
  return (
    <Scroll className="grid grid-cols-[minmax(0,1fr)] content-start gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <p role="status" className="min-w-0 flex-1 text-sm text-muted-foreground">
          {isBusy ? t('The agents are working on it') : t('The agents are on watch')}
        </p>
      </div>
      <Loaded query={live}>
        {({ rounds, feed, talk }) =>
          feed.length + talk.length ? (
            <>
              <ul className="grid grid-cols-[minmax(0,1fr)] gap-2">
                {Object.entries(rounds)
                  .sort(([, a], [, b]) => b.started - a.started)
                  .map(([symbol, round]) => (
                    <RoundCard key={symbol} symbol={symbol} round={round} />
                  ))}
              </ul>
              <ul
                aria-label={t('What the agents say')}
                className="grid grid-cols-[minmax(0,1fr)] gap-3.5 pt-1"
              >
                <AnimatePresence initial={false}>
                  {together(feed, talk, names).map((line) => (
                    <Line key={`${line.id}:${line.time}`} line={line} />
                  ))}
                </AnimatePresence>
              </ul>
            </>
          ) : (
            <Nothing Icon={MessagesSquare} title={t('Nobody has spoken yet')}>
              {t('They begin right after the start, or when you press "Decide now".')}
            </Nothing>
          )
        }
      </Loaded>
    </Scroll>
  );
}
