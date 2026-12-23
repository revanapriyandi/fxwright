// What everybody feels. The agents say so themselves; the rest follows from what happens.
import type { Round } from '@/api/types/team';

import type { Emotion } from './face';
import type { Seated } from './scenery';

const RESULTS: Partial<Record<string, Emotion>> = {
  opened: 'happy',
  closed: 'confident',
  rejected: 'sad',
  unknown: 'worried',
};

type Feel = (step: Seated, round: Round | undefined) => Emotion;

const thinker =
  (atWork: Emotion): Feel =>
  ({ state, feeling }, round) => {
    if (state === 'working') return atWork;
    if (state === 'failed') return 'worried';
    const isSudden = round?.why === 'jump' || round?.why === 'owner';
    if (isSudden && round.ended === null) return 'surprised';
    return feeling || 'calm';
  };

const BY_ROLE: Record<Seated['role'], Feel> = {
  research: thinker('curious'),
  decide: thinker('focused'),
  second: thinker('focused'),
  guard: ({ state }) =>
    state === 'failed' ? 'annoyed' : state === 'done' ? 'confident' : 'calm',
  execute: (_, round) => RESULTS[round?.result ?? ''] ?? 'calm',
  owner: () => 'calm',
};

/** `isAsleep`: the bot is switched off. Whoever is spoken to wakes up. */
export function emotionOf(
  step: Seated,
  round: Round | undefined,
  isAsleep: boolean,
): Emotion {
  if (step.role === 'owner') return 'calm';
  if (step.isReplying) return 'curious';
  if (step.isFresh) return step.feeling || 'calm';
  if (isAsleep) return 'sleepy';
  if (step.duty && round?.ended !== null) {
    return step.role === 'research' ? 'curious' : 'focused';
  }
  return BY_ROLE[step.role](step, round);
}
