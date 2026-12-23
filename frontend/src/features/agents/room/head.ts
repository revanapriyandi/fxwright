// The heads of the robots, and the one of the owner.
import { type BufferGeometry, CapsuleGeometry, type Mesh, SphereGeometry } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

import { createFace, type Face } from './face';
import { TOPS } from './hats';
import type { Look } from './looks';
import { type Paint, part } from './paint';

interface Skull {
  make: () => BufferGeometry;
  /** Its height, and how far in front the face lies. */
  top: number;
  face: number;
}

const SKULLS: Record<Look['head'], Skull> = {
  box: {
    make: () => new RoundedBoxGeometry(0.76, 0.6, 0.5, 5, 0.17),
    top: 0.57,
    face: 0.225,
  },
  round: {
    make: () => new SphereGeometry(0.37, 40, 28).scale(1.12, 0.92, 0.8),
    top: 0.61,
    face: 0.27,
  },
  screen: {
    make: () => new RoundedBoxGeometry(0.86, 0.62, 0.4, 5, 0.08),
    top: 0.58,
    face: 0.18,
  },
  egg: {
    make: () => new CapsuleGeometry(0.33, 0.14, 10, 32).scale(1, 1, 0.8),
    top: 0.67,
    face: 0.24,
  },
  person: {
    make: () => new SphereGeometry(0.31, 40, 28).scale(0.95, 1.08, 0.95),
    top: 0.61,
    face: 0.255,
  },
};

export function headOf(look: Look, paint: Paint): { parts: Mesh[]; face: Face } {
  const { make, top, face: z } = SKULLS[look.head];
  const face = createFace(look, paint, look.head === 'person' ? z : z + 0.045);
  const visor = new RoundedBoxGeometry(0.58, 0.41, 0.08, 4, 0.04);
  return {
    face,
    parts: [
      part(make(), paint.skin, [0, 0.27, 0]),
      ...(look.head === 'person' ? [] : [part(visor, paint.dark, [0, 0.285, z])]),
      ...TOPS[look.top](paint, top),
      ...face.parts,
    ],
  };
}
