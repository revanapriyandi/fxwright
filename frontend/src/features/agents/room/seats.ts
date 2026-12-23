// Who sits where. The one who decides has the head of the table, the facts come in on the left,
// and the code that checks and sends sits on the right, in the order the work runs.
import type { WorkerRole } from '@/api/types/team';

import { type Look, lookOf } from './looks';

/** The chair for an agent that does not exist yet. */
export const FREE = 'free';

export interface Guest {
  id: string;
  role: WorkerRole;
  look?: number;
}

export interface Seat {
  id: string;
  role: WorkerRole;
  look: Look;
  x: number;
  z: number;
  /** Which way it looks, around the vertical axis. */
  turn: number;
  /** The executor stands at its console instead of sitting at the table. */
  stands: boolean;
}

/** The table is an oval of this size, and the chairs stand on a larger one around it. */
export const TABLE = { x: 3.1, z: 1.65, height: 0.86 };
const AROUND = { x: 4.15, z: 2.75 };
const CONSOLE = { x: 5.1, z: -3.5 };
const [LEFT, BACK, RIGHT, FRONT] = [194, 90, -14, -56]; // degrees

type Who = Pick<Seat, 'id' | 'role' | 'look'>;

const at = (who: Who, degrees: number): Seat => {
  const angle = (degrees * Math.PI) / 180;
  const x = Math.cos(angle) * AROUND.x;
  const z = -Math.sin(angle) * AROUND.z;
  return { ...who, x, z, turn: Math.atan2(-x * 0.8, 0.9 - z), stands: false };
};

export function seatsOf(guests: Guest[]): Seat[] {
  const of = (role: WorkerRole): Who[] =>
    guests
      .filter((one) => one.role === role)
      .map(({ id, look = 0 }, i) => ({ id, role, look: lookOf(role, look, i) }));
  // The free chair stands on the left, away from the owner's, and does not count as an agent.
  const isFree = ({ id }: Who): boolean => id === FREE;
  const others = [
    ...of('second').filter(isFree),
    ...of('second').filter((who) => !isFree(who)),
  ];
  const half = Math.floor(others.length / 2);
  const left = [...of('research'), ...others.slice(0, half)];
  const right = [...others.slice(half), ...of('guard')];
  return [
    ...left.map((who, i) => at(who, LEFT - (i * (LEFT - BACK)) / left.length)),
    ...of('decide').map((who) => at(who, BACK)),
    ...right.map((who, i) => at(who, BACK - ((i + 1) * (BACK - RIGHT)) / right.length)),
    ...of('owner').map((who) => at(who, FRONT)),
    ...of('execute').map((who) => ({ ...who, ...CONSOLE, turn: -0.7, stands: true })),
  ];
}
