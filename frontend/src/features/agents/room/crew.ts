// Everybody in the room: who comes, who leaves, and who has a reason to get up.
import type { Scene } from 'three';

import { clean } from './clean';
import { createMember, type Member } from './member';
import type { Palette } from './palette';
import { FREE, type Seat } from './seats';
import type { Scenery } from './stage';
import { nearest, SPOTS } from './walk';

const [ROUND, STAY] = [22, 11]; // seconds from one walk to the next, and until it returns
/** Whose work asks for walking, and where to: the news on the screen, the corners of the room. */
const ROUNDS: Partial<Record<Seat['role'], number[]>> = {
  research: [0, 1],
  guard: [3, 1, 2],
};

export interface Crew {
  members: () => Member[];
  /** Seats the team. Those who are here already only move up. */
  seat: (seats: Seat[]) => void;
  walks: (scenery: Scenery, time: number) => void;
  /** Everybody goes on with what they do. Returns whoever has the word. */
  tick: (scenery: Scenery, time: number, passed: number) => Member | undefined;
}

/** How far to turn the head to see somebody. */
function gazeAt({ root }: Member, star: Member | undefined): number {
  if (!star || star.root === root) return 0;
  const { x, z } = star.root.position;
  const way = Math.atan2(x - root.position.x, z - root.position.z);
  return nearest(way - root.rotation.y);
}

const keyOf = ({ id, look }: Seat): string => id + JSON.stringify(look);

export function createCrew(scene: Scene, palette: Palette): Crew {
  const here = new Map<string, Member>();
  let isOpen = false;

  const leave = (member: Member): void => {
    here.delete(member.id);
    for (const group of [member.root, member.place]) {
      scene.remove(group);
      clean(group);
    }
  };
  const enter = (seat: Seat, index: number): void => {
    const isFree = seat.id === FREE;
    const member = createMember(seat, palette, index, isOpen && !isFree);
    member.root.visible = !isFree;
    here.set(seat.id, member);
    scene.add(member.root, member.place);
    member.go(null);
  };

  return {
    members: () => [...here.values()],
    seat: (seats) => {
      const wanted = new Set(seats.map(keyOf));
      for (const member of [...here.values()]) {
        if (!wanted.has(keyOf(member.seat))) leave(member);
      }
      seats.forEach((seat, i) => {
        const known = here.get(seat.id);
        if (known) known.move(seat);
        else enter(seat, i);
      });
      isOpen = true;
    },
    tick: ({ moods, emotions, speaker, isIdle }, time, passed) => {
      const star = isIdle ? undefined : here.get(speaker ?? '');
      for (const member of here.values()) {
        member.tick(time, passed, {
          mood: moods[member.id] ?? 'waiting',
          emotion: emotions[member.id] ?? 'calm',
          gaze: gazeAt(member, star),
        });
      }
      return star;
    },
    walks: ({ isIdle, moods }, time) => {
      const isOnRound = isIdle && time % ROUND < STAY;
      const stop = Math.floor(time / ROUND);
      for (const member of here.values()) {
        const { role, id } = member.seat;
        const isOnDuty = isOnRound && moods[id] === 'watching';
        const isReading = role === 'research' && moods[id] === 'working';
        const spots = isReading || isOnDuty ? (ROUNDS[role] ?? []) : [];
        member.go(
          spots.length ? SPOTS[spots[isReading ? 0 : stop % spots.length]] : null,
        );
      }
    },
  };
}
