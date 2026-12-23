// Brings together what the agents said for a decision and what was said at the table.
import type { TalkLine, TeamLive } from '@/api/types/team';
import { t } from '@/lib/i18n';

import type { Seated } from './scenery';

export const OWNER = 'owner';
const FRESH = 18; // seconds that somebody goes on gesturing

const isAbout =
  (symbol: string) =>
  (line: TalkLine): boolean =>
    !line.symbol || line.symbol === symbol;

/** Everybody with the latest words, the owner included once inside. */
export function withTalk(
  steps: Seated[],
  live: TeamLive | undefined,
  symbol: string,
  { isInside, isRunning }: { isInside: boolean; isRunning: boolean },
): Seated[] {
  const lines = (live?.talk ?? []).filter(isAbout(symbol));
  const owner: Seated = {
    ...{ id: OWNER, name: t('You'), role: 'owner', state: 'waiting', text: '' },
  };
  return (isInside ? [...steps, owner] : steps).map((one) => {
    const step = isRunning ? { ...one, duty: live?.duties?.[one.id] } : one;
    const line = lines.findLast(({ who }) => who === step.id);
    const isReplying = live?.replying?.includes(step.id) ?? false;
    if (!line || line.time < (step.ended ?? 0)) return { ...step, isReplying };
    const isFresh = (live?.now ?? 0) - line.time < FRESH;
    const { text, feeling, time } = line;
    return { ...step, text, feeling, ended: time, isReplying, isFresh, isTalk: true };
  });
}
