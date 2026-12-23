// What the robots wear on their heads. `top` is the height of the head below it.
import {
  CapsuleGeometry,
  ConeGeometry,
  CylinderGeometry,
  type Mesh,
  SphereGeometry,
  TorusGeometry,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

import type { Look } from './looks';
import { type Paint, part } from './paint';

const turned = (mesh: Mesh, x: number, z = 0): Mesh => {
  mesh.rotation.set(x, 0, z);
  return mesh;
};
const BOTH = [-1, 1];

export const TOPS: Record<Look['top'], (paint: Paint, top: number) => Mesh[]> = {
  antenna: ({ dark, glow }, top) => [
    part(new CylinderGeometry(0.014, 0.014, 0.16), dark, [0, top + 0.07, 0]),
    part(new SphereGeometry(0.052, 16, 12), glow, [0, top + 0.17, 0]),
  ],
  dish: ({ dark, trim, glow }, top) => [
    part(new CylinderGeometry(0.02, 0.03, 0.12), dark, [0, top + 0.03, 0]),
    turned(
      part(new ConeGeometry(0.17, 0.1, 28), trim, [0, top + 0.14, 0.03]),
      Math.PI + 0.75,
    ),
    part(new SphereGeometry(0.035, 12, 10), glow, [0, top + 0.22, 0.1]),
  ],
  twins: ({ dark, glow }, top) =>
    BOTH.flatMap((side) => [
      turned(
        part(new CylinderGeometry(0.013, 0.013, 0.2), dark, [side * 0.2, top + 0.07, 0]),
        0,
        -side * 0.35,
      ),
      part(new SphereGeometry(0.043, 14, 10), glow, [side * 0.235, top + 0.17, 0]),
    ]),
  cap: ({ trim }, top) => [
    part(new SphereGeometry(0.335, 32, 12, 0, 7, 0, 1.3), trim, [0, top - 0.32, 0]),
    part(new CylinderGeometry(0.21, 0.21, 0.025, 28), trim, [0, top - 0.21, 0.24]),
  ],
  ears: ({ skin, glow }, top) =>
    BOTH.flatMap((side) => [
      turned(
        part(new ConeGeometry(0.12, 0.24, 20), skin, [side * 0.22, top - 0.01, 0]),
        0,
        -side * 0.35,
      ),
      turned(
        part(new ConeGeometry(0.06, 0.14, 16), glow, [side * 0.22, top - 0.02, 0.07]),
        0,
        -side * 0.35,
      ),
    ]),
  headset: ({ dark, trim }, top) => [
    part(new TorusGeometry(0.42, 0.028, 12, 40, Math.PI), dark, [0, top - 0.33, 0]),
    ...BOTH.map((side) =>
      turned(
        part(new CylinderGeometry(0.12, 0.12, 0.09, 28), trim, [
          side * 0.42,
          top - 0.3,
          0,
        ]),
        0,
        Math.PI / 2,
      ),
    ),
    turned(
      part(new CapsuleGeometry(0.018, 0.24, 4, 8), dark, [0.38, top - 0.42, 0.18]),
      1.2,
    ),
  ],
  beanie: ({ trim, skin }, top) => [
    part(new SphereGeometry(0.36, 32, 12, 0, 7, 0, 1.4), trim, [0, top - 0.14, 0]),
    part(new SphereGeometry(0.07, 16, 12), skin, [0, top + 0.25, 0]),
  ],
  hair: ({ dark }, top) => [
    turned(
      part(new SphereGeometry(0.325, 36, 18, 0, 7, 0, 1.45), dark, [
        0,
        top - 0.31,
        -0.03,
      ]),
      -0.35,
    ),
  ],
  crest: ({ trim }, top) =>
    [0, 1, 2].map((i) =>
      part(new RoundedBoxGeometry(0.07, 0.17 - i * 0.03, 0.15, 3, 0.03), trim, [
        0,
        top + 0.04 - i * 0.03,
        0.12 - i * 0.15,
      ]),
    ),
};
