// How a robot moves. It glides from every pose to the next, and looks at whoever speaks.
import type { Group } from 'three';

import { assemble } from './body';
import type { Emotion } from './face';
import type { Look } from './looks';
import { createHalo } from './halo';
import { CALM, type Mood, type Pose, poseOf } from './poses';

const REST = -0.72; // of an arm that lies on the table
const EASE = 6; // how fast a pose is taken, per second

export interface Act {
  mood: Mood;
  emotion: Emotion;
  /** Sideways to what it looks at, seen from the body. */
  gaze: number;
}

export interface Robot {
  root: Group;
  /** `passed` in seconds since the last picture, so that every screen shows the same speed. */
  tick: (time: number, passed: number, act: Act) => void;
}

export function createRobot(look: Look, warn: string, offset: number): Robot {
  const { root, head, arms, face, paint } = assemble(look);
  const now: Pose = { ...CALM, light: 0 };
  let gaze = 0;
  const halo = createHalo(look.accent);
  root.add(halo.root);
  return {
    root,
    tick: (time, passed, act) => {
      const s = time + offset;
      const wish = poseOf(act.mood, act.emotion, s);
      const share = 1 - Math.exp(-EASE * passed);
      for (const key of Object.keys(now) as (keyof Pose)[]) {
        now[key] += (wish[key] - now[key]) * share;
      }
      gaze += (Math.min(Math.max(act.gaze, -0.95), 0.95) - gaze) * share * 0.7;
      head.rotation.set(now.nod, now.turn + gaze, now.tilt);
      arms[0].rotation.set(REST - now.right, 0, now.right * 0.3);
      arms[1].rotation.set(REST - now.left, 0, -now.left * 0.3);
      halo.tick(s, passed, act.mood === 'working');
      root.position.y = now.hop + Math.sin(s * 1.3) * 0.018;
      face.tick(s, passed, act.emotion, act.mood === 'talking' ? 1 : 0);
      if (look.head === 'person') return;
      const colour = act.mood === 'failed' ? warn : look.accent;
      paint.glow.color.set(colour);
      paint.glow.emissive.set(colour);
      paint.glow.emissiveIntensity = Math.max(now.light, 0.25);
    },
  };
}
