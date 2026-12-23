// What the room shows, worked out from what the bot reports about its agents.
import type { LiveStep, Round, TeamOverview } from '@/api/types/team';
import { actionName, agentName } from '@/components/team/look';
import { t } from '@/lib/i18n';
import { OUTCOMES } from '@/lib/outcomes';

import type { Notice } from './board';
import { emotionOf } from './emotions';
import { levelsOf, outcomeOf } from './result';
import type { Mood } from './poses';
import type { Scenery } from './stage';

export type Seated = Pick<
  LiveStep,
  'id' | 'name' | 'role' | 'state' | 'text' | 'ended' | 'vote' | 'feeling'
> & {
  look?: number;
  /** What it keeps an eye on between two decisions. */
  duty?: string;
  /** The text was said at the table, not for a decision. */
  isTalk?: boolean;
  isFresh?: boolean;
  isReplying?: boolean;
};

const CODE = [
  { id: 'guard', name: 'Risk guard', role: 'guard' },
  { id: 'executor', name: 'Executor', role: 'execute' },
] as const;

/** The settings say who is on the team, and the round says what each of them does. */
export function stepsOf(round: Round | undefined, team?: TeamOverview): Seated[] {
  const members = (team?.members ?? []).filter(({ enabled }) => enabled);
  const steps = new Map(round?.steps.map((step) => [step.id, step]));
  return [...members, ...CODE].map(({ id, name, role, ...more }) => ({
    ...{ id, name, role, state: 'waiting', text: '' },
    look: 'look' in more ? more.look : 0,
    ...steps.get(id),
  }));
}

/** Whoever spoke last. Once it is over, the word goes to the one who decides. */
export function speakerOf(steps: Seated[], isOver: boolean): Seated | undefined {
  const latest = (some: Seated[]): Seated | undefined =>
    [...some].sort((a, b) => (a.ended ?? 0) - (b.ended ?? 0)).at(-1);
  const talk = latest(steps.filter(({ isTalk }) => isTalk));
  if (talk && isOver) return talk;
  const spoken = steps.filter(({ text }) => text);
  const failed = spoken.findLast(({ state }) => state === 'failed');
  const lead = spoken.find(({ role }) => role === 'decide');
  if (isOver) return failed ?? lead ?? spoken.at(-1);
  return latest(spoken);
}

const TRACK: Record<LiveStep['state'], Notice['track'][number]> = {
  waiting: 'open',
  working: 'busy',
  done: 'done',
  failed: 'failed',
  skipped: 'open',
};

function headline(steps: Seated[], round?: Round): string {
  const busy = steps.filter(({ state }) => state === 'working');
  if (busy.length) {
    const names = busy.map(({ name }) => agentName(name)).join(', ');
    return t('{name} is thinking', { name: names });
  }
  if (!round?.result) return t('The agents are on watch');
  const lead = steps.find(({ role }) => role === 'decide')?.text.split(':')[0] ?? '';
  const result = OUTCOMES[round.result]?.[1] ?? round.result;
  return lead && round.result !== 'opened' ? `${actionName(lead)}. ${result}` : result;
}

/** `steps` belong to the decision, `people` are the same with what they said at the table. */
export function sceneryOf(
  { steps, people, round }: { steps: Seated[]; people: Seated[]; round?: Round },
  { speaker, focus }: { speaker: string | undefined; focus: string | null },
  title: string,
  isAsleep: boolean,
): Omit<Scenery, 'candles'> {
  const isBusy = round?.ended === null;
  const moodOf = ({ id, state, duty, isFresh, isReplying }: Seated): Mood => {
    if (isReplying) return 'working';
    // The researcher reads on while nobody has to decide anything.
    if (!isBusy && duty?.startsWith('reads ')) return 'working';
    if (!isBusy && !isFresh && duty) return 'watching';
    if (isFresh || (isBusy && id === speaker && state !== 'failed')) return 'talking';
    return state;
  };
  const by = <T>(find: (one: Seated) => T): Record<string, T> =>
    Object.fromEntries(people.map((one) => [one.id, find(one)]));
  return {
    moods: by(moodOf),
    emotions: by((one) => emotionOf(one, round, isAsleep)),
    isIdle: !isBusy && !people.some(({ isFresh, isReplying }) => isFresh || isReplying),
    steps: Object.fromEntries(steps.map(({ id, state }) => [id, state])),
    asked: people.filter(({ isReplying }) => isReplying).map(({ id }) => id),
    speaker,
    focus,
    notice: {
      title,
      price: '',
      text: headline(steps, round),
      track: steps.map(({ state }) => TRACK[state]),
    },
    levels: levelsOf(round),
    outcome: outcomeOf(steps, round),
    votes: by(({ vote }) => (vote ? actionName(vote) : '')),
  };
}
