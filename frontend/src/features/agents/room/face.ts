// The face of a robot: eyes, brows, mouth, blushing cheeks and a tear. All of it glides.
import {
  CapsuleGeometry,
  type Mesh,
  MeshStandardMaterial,
  SphereGeometry,
  TorusGeometry,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

import type { Feeling } from '@/api/types/team';

import type { Look } from './looks';
import { type Paint, part } from './paint';

/** Two more than the agents name themselves: deep in thought, and asleep. */
export type Emotion = Feeling | 'focused' | 'sleepy';

interface Expression {
  /** How far the eyes are open, 1 is normal. */
  lid: number;
  /** The brows: above zero they rise in the middle, as in sorrow; below they frown. */
  brow: number;
  lift: number;
  /** From -1, turned down, to 1, a wide smile. */
  mouth: number;
  /** How far the mouth stands open. */
  open: number;
  blush: number;
  tear: number;
}

const CALM: Expression = {
  ...{ lid: 1, brow: 0, lift: 0, mouth: 0.35, open: 0, blush: 0, tear: 0 },
};

const FACES: Record<Emotion, Expression> = {
  calm: CALM,
  curious: { ...CALM, lid: 1.2, lift: 0.025, brow: 0.12, mouth: 0.25 },
  focused: { ...CALM, lid: 0.68, brow: -0.16, lift: -0.012, mouth: 0.02 },
  confident: { ...CALM, lid: 0.85, brow: -0.1, mouth: 0.85 },
  doubtful: { ...CALM, lid: 0.72, brow: 0.24, mouth: -0.3 },
  worried: { ...CALM, lid: 1.12, brow: 0.48, lift: 0.015, mouth: -0.6 },
  surprised: { ...CALM, lid: 1.5, lift: 0.05, mouth: 0.05, open: 0.9 },
  happy: { ...CALM, lid: 0.5, lift: 0.02, mouth: 1, blush: 0.85 },
  sad: { ...CALM, lid: 0.62, brow: 0.55, mouth: -0.95, tear: 1 },
  annoyed: { ...CALM, lid: 0.58, brow: -0.5, lift: -0.02, mouth: -0.5 },
  sleepy: { ...CALM, lid: 0.1, mouth: 0.08 },
};

const BLINK = 0.14; // seconds
const EYE = 0.31; // heights inside the head
const MOUTH = 0.175;

export interface Face {
  parts: Mesh[];
  /** `talk` from 0 to 1: how far the mouth moves with the words. */
  tick: (time: number, passed: number, emotion: Emotion, talk: number) => void;
}

function eyesOf(kind: Look['eyes'], { glow }: Paint, z: number): Mesh[] {
  if (kind === 'bar') {
    return [part(new RoundedBoxGeometry(0.38, 0.075, 0.04, 3, 0.02), glow, [0, EYE, z])];
  }
  return [-0.13, 0.13].map((x) => {
    const shape =
      kind === 'pills'
        ? new CapsuleGeometry(0.042, 0.06, 4, 12)
        : new SphereGeometry(0.058, 20, 14);
    return part(shape, glow, [x, EYE, z]);
  });
}

const clear = (color: string): MeshStandardMaterial =>
  new MeshStandardMaterial({ color, emissive: color, transparent: true, opacity: 0 });

/** `z` is where the face lies in front of the middle of the head. */
export function createFace(look: Look, paint: Paint, z: number): Face {
  const eyes = eyesOf(look.eyes, paint, z);
  const brows = [-1, 1].map((side) =>
    part(new CapsuleGeometry(0.013, 0.085, 4, 8), paint.glow, [side * 0.13, 0.4, z]),
  );
  const smile = part(new TorusGeometry(0.072, 0.0135, 8, 28, Math.PI), paint.glow, [
    0,
    MOUTH,
    z,
  ]);
  const hole = part(new SphereGeometry(0.045, 20, 14), paint.glow, [0, MOUTH, z - 0.02]);
  const [pink, water] = [clear('#ff7f9f'), clear('#6fc7ff')];
  const cheeks = [-0.215, 0.215].map((x) =>
    part(new SphereGeometry(0.04, 16, 12).scale(1.3, 0.8, 0.4), pink, [x, 0.215, z]),
  );
  const tear = part(new SphereGeometry(0.024, 12, 10).scale(0.8, 1.3, 0.8), water, [
    0.15,
    EYE,
    z + 0.02,
  ]);
  const now = { ...CALM };
  let words = 0;

  return {
    parts: [...eyes, ...brows, smile, hole, ...cheeks, tear],
    tick: (time, passed, emotion, talk) => {
      const share = 1 - Math.exp(-7 * passed);
      for (const key of Object.keys(now) as (keyof Expression)[]) {
        now[key] += (FACES[emotion][key] - now[key]) * share;
      }
      words += (talk - words) * share;
      const shut = time % 4.3;
      const lid = shut < BLINK ? 1 - Math.sin((shut / BLINK) * Math.PI) * 0.9 : 1;
      for (const eye of eyes) eye.scale.set(1, Math.max(now.lid * lid, 0.08), 1);
      brows.forEach((brow, i) => {
        const side = i ? 1 : -1;
        brow.position.y = 0.41 + now.lift + Math.min(now.lid - 1, 0) * 0.04;
        brow.rotation.z = Math.PI / 2 - side * now.brow;
      });
      const spoken = words * Math.abs(Math.sin(time * 9.5) * Math.sin(time * 5.3 + 1));
      const open = Math.min(now.open + spoken, 1);
      // The arc opens downwards; turned over it smiles.
      smile.scale.set(1 - open * 0.35, -now.mouth * 0.85 || 0.01, 1);
      smile.position.y = MOUTH + now.mouth * 0.03;
      smile.visible = open < 0.55;
      hole.scale.set(0.75 + open * 0.3, Math.max(open * 1.25, 0.01), 0.6);
      hole.visible = open > 0.12;
      pink.opacity = now.blush;
      const fall = (time * 0.55) % 1;
      tear.position.y = EYE - 0.05 - fall * 0.24;
      water.opacity = now.tear * Math.sin(fall * Math.PI);
    },
  };
}
