// What a body does: for the work it has, and on top of that for what it feels.
import type { Emotion } from './face';

export type Mood =
  'waiting' | 'watching' | 'working' | 'talking' | 'done' | 'failed' | 'skipped';

export interface Pose {
  /** Of the head: down, sideways, to the shoulder. */
  nod: number;
  turn: number;
  tilt: number;
  /** Of the arms, up. */
  right: number;
  left: number;
  /** Of the whole body, up. */
  hop: number;
  /** Brightness of the eyes. */
  light: number;
}

export const CALM: Pose = {
  ...{ nod: 0, turn: 0, tilt: 0, right: 0, left: 0, hop: 0, light: 0.8 },
};

const idle = (s: number): Pose => ({
  ...CALM,
  nod: Math.sin(s * 0.7) * 0.03,
  turn: Math.sin(s * 0.45) * 0.22,
  tilt: Math.sin(s * 0.3) * 0.05,
});

/** On duty: eyes on the figures, a note now and then. */
const watching = (s: number): Pose => {
  const notes = Math.max(Math.sin(s * 0.55), 0) ** 3;
  return {
    ...CALM,
    nod: 0.06 + notes * 0.14,
    turn: Math.sin(s * 0.8) * 0.3 * (1 - notes),
    tilt: Math.sin(s * 0.5) * 0.05,
    right: notes * (0.2 + Math.max(Math.sin(s * 9), 0) * 0.15),
    left: notes * 0.1,
    light: 1.3 + Math.sin(s * 2) * 0.2,
  };
};

const POSES: Record<Mood, (time: number) => Pose> = {
  watching,
  waiting: idle,
  done: (s) => ({ ...idle(s), light: 1.2 }),
  skipped: (s) => ({ ...idle(s), light: 0.6 }),
  failed: (s) => ({ ...CALM, nod: 0.12, turn: Math.sin(s * 2.6) * 0.2, light: 1.5 }),
  working: (s) => ({
    ...CALM,
    nod: 0.15 + Math.sin(s * 2.1) * 0.05,
    turn: Math.sin(s * 1.5) * 0.22,
    tilt: Math.sin(s * 0.9) * 0.09,
    right: 0.2 + Math.max(Math.sin(s * 8), 0) * 0.2,
    left: 0.2 + Math.max(Math.sin(s * 8 + 2.4), 0) * 0.2,
    light: 1.7 + Math.sin(s * 5) * 0.6,
  }),
  talking: (s) => ({
    ...CALM,
    nod: Math.sin(s * 4.6) * 0.06,
    turn: Math.sin(s * 1.1) * 0.16,
    tilt: Math.sin(s * 1.9) * 0.07,
    right: 0.95 + Math.sin(s * 3.1) * 0.35,
    left: 0.25 + Math.sin(s * 2.2) * 0.2,
    light: 1.9,
  }),
};

const GESTURES: Record<Emotion, (time: number) => Partial<Pose>> = {
  calm: () => ({}),
  focused: () => ({ nod: 0.05 }),
  curious: (s) => ({ tilt: 0.16, nod: -0.04 + Math.sin(s * 1.3) * 0.04 }),
  confident: (s) => ({
    nod: -0.08,
    right: 0.15,
    hop: Math.abs(Math.sin(s * 1.6)) * 0.015,
  }),
  doubtful: (s) => ({ tilt: -0.17, turn: Math.sin(s * 1.6) * 0.1, left: 0.35 }),
  worried: (s) => ({ nod: 0.08, turn: Math.sin(s * 3) * 0.1, right: 0.5, left: 0.5 }),
  surprised: (s) => ({
    nod: -0.16,
    right: 0.8,
    left: 0.8,
    hop: Math.abs(Math.sin(s * 5)) * 0.04,
  }),
  happy: (s) => ({
    tilt: Math.sin(s * 4) * 0.12,
    right: 0.7 + Math.sin(s * 8) * 0.3,
    left: 0.7 - Math.sin(s * 8) * 0.3,
    hop: Math.abs(Math.sin(s * 4)) * 0.09,
  }),
  sad: (s) => ({
    nod: 0.24,
    tilt: 0.08,
    hop: -0.03 + Math.sin(s * 1.2) * 0.01,
    light: -0.3,
  }),
  annoyed: (s) => ({ nod: 0.07, turn: Math.sin(s * 5) * 0.12, right: 0.25, left: 0.25 }),
  sleepy: (s) => ({ nod: 0.27 + Math.sin(s * 0.9) * 0.05, tilt: 0.12, light: -0.5 }),
};

export function poseOf(mood: Mood, emotion: Emotion, time: number): Pose {
  const pose = POSES[mood](time);
  for (const [key, more] of Object.entries(GESTURES[emotion](time))) {
    pose[key as keyof Pose] += more;
  }
  return pose;
}
