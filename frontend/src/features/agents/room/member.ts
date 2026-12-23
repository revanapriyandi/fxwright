// A robot with a chair of its own, and the will to go somewhere.
import type { Group } from 'three';

import { placeOf } from './furniture';
import type { Palette } from './palette';
import { type Act, createRobot } from './robot';
import type { Seat } from './seats';
import { DOOR, nearest, pathOf, type Spot } from './walk';

const SPEED = 2.1; // per second, on the way

export interface Member {
  id: string;
  seat: Seat;
  root: Group;
  /** Its chair, or its console. */
  place: Group;
  /** Sends it to a place, or back to its chair. Asking twice changes nothing. */
  go: (spot: Spot | null) => void;
  /** Gives it another chair, for example because somebody new sits down beside it. */
  move: (seat: Seat) => void;
  tick: (time: number, passed: number, act: Act) => void;
}

interface Walk {
  path: ReturnType<typeof pathOf>;
  seconds: number;
  passed: number;
}

const smooth = (t: number): number => t * t * (3 - 2 * t);
const near = (speed: number, passed: number): number => 1 - Math.exp(-speed * passed);

/** Where somebody is on the way, and which way it looks. */
function stepOn(walk: Walk, passed: number): Spot & { isThere: boolean } {
  walk.passed += passed;
  const share = smooth(Math.min(walk.passed / walk.seconds, 1));
  const { x, z } = walk.path.getPointAt(share);
  const ahead = walk.path.getTangentAt(Math.min(share + 0.02, 1));
  return { x, z, turn: Math.atan2(ahead.x, ahead.z), isThere: share > 0.96 };
}

function slide(group: Group, to: Spot, share: number): void {
  group.position.x += (to.x - group.position.x) * share;
  group.position.z += (to.z - group.position.z) * share;
}

/** Newcomers walk in through the door. Those who were here before sit already. */
export function createMember(
  first: Seat,
  palette: Palette,
  index: number,
  isNew: boolean,
): Member {
  const robot = createRobot(first.look, palette.warn, index * 1.37);
  const { root } = robot;
  const start: Spot = isNew ? DOOR : first;
  root.position.set(start.x, 0, start.z);
  root.rotation.y = start.turn;
  root.scale.setScalar(0.01);
  let goal = start;
  let walk: Walk | null = null;
  let lean = 0;

  const member: Member = {
    ...{ id: first.id, seat: first, root, place: placeOf(first, palette) },
    go: (spot) => {
      const next = spot ?? member.seat;
      if (next === goal) return;
      const path = pathOf(root.position, next, member.seat);
      walk = { path, seconds: Math.max(path.getLength() / SPEED, 0.6), passed: 0 };
      goal = next;
    },
    move: (seat) => {
      const isSeated = goal === member.seat;
      member.seat = seat;
      if (isSeated) goal = seat; // it slides along together with its chair
    },
    tick: (time, passed, act) => {
      robot.tick(time, passed, act);
      const { seat, place } = member;
      const share = near(5, passed);
      root.scale.setScalar(root.scale.x + (1 - root.scale.x) * share);
      slide(place, seat, share);
      place.rotation.y += nearest(seat.turn - place.rotation.y) * share;
      let { turn } = goal;
      if (walk) {
        const now = stepOn(walk, passed);
        root.position.x = now.x;
        root.position.z = now.z;
        if (!now.isThere) turn = now.turn;
        if (walk.passed >= walk.seconds) walk = null;
      } else {
        slide(root, goal, share);
      }
      root.rotation.y += nearest(turn - root.rotation.y) * near(7, passed);
      // It leans into the walk and floats a little higher than it sits.
      lean += ((walk ? 1 : 0) - lean) * share;
      root.rotation.x = lean * 0.13;
      root.position.y += lean * (0.06 + Math.sin(time * 6) * 0.03);
    },
  };
  return member;
}
