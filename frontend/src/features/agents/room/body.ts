// Puts a robot together: head, body, arms and what belongs to its work.
import {
  CapsuleGeometry,
  CylinderGeometry,
  Group,
  type Mesh,
  SphereGeometry,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

import type { Face } from './face';
import { headOf } from './head';
import type { Look } from './looks';
import { type Paint, paintOf, part } from './paint';

export interface Parts {
  root: Group;
  head: Group;
  arms: [right: Group, left: Group];
  face: Face;
  paint: Paint;
}

function armOf(side: number, { cloth, trim }: Paint): Group {
  const arm = new Group();
  arm.position.set(side * 0.38, 1.32, 0);
  arm.add(
    part(new CapsuleGeometry(0.075, 0.34, 4, 12), cloth, [0, -0.2, 0]),
    part(new SphereGeometry(0.09, 16, 12), trim, [0, -0.44, 0]),
  );
  return arm;
}

function chestOf({ head, shirt }: Look, { cloth, trim, glow }: Paint): Mesh[] {
  const isSoft = head !== 'box' && head !== 'screen';
  const chest = isSoft
    ? new CapsuleGeometry(0.31, 0.16, 10, 32).scale(1, 1, 0.8)
    : new RoundedBoxGeometry(0.62, 0.7, 0.44, 5, 0.18);
  const badge = part(new RoundedBoxGeometry(0.2, 0.11, 0.04, 3, 0.02), glow, [
    0,
    1.2,
    isSoft ? 0.24 : 0.21,
  ]);
  return [
    part(chest, cloth, [0, 1.1, 0]),
    part(new CylinderGeometry(shirt ? 0.12 : 0.2, 0.2, 0.09, 28), trim, [0, 1.47, 0]),
    part(new CylinderGeometry(0.2, shirt ? 0.2 : 0.08, 0.34, 24), shirt ? cloth : trim, [
      0,
      shirt ? 0.72 : 0.62,
      0,
    ]),
    ...(shirt ? [] : [badge]),
  ];
}

const shoulders = ({ trim }: Paint): Mesh[] =>
  [-0.4, 0.4].map((x) => part(new SphereGeometry(0.15, 24, 16), trim, [x, 1.36, 0]));

function shieldOf({ trim, glow }: Paint): Group {
  const shield = new Group();
  const plate = new CylinderGeometry(0.27, 0.27, 0.05, 6).rotateX(Math.PI / 2);
  shield.add(
    part(plate, trim, [0, 0, 0]),
    part(new RoundedBoxGeometry(0.07, 0.24, 0.03, 3, 0.012), glow, [0, 0, 0.035]),
  );
  shield.position.set(-0.05, -0.36, 0.13);
  shield.rotation.x = 0.75;
  return shield;
}

export function assemble(look: Look): Parts {
  const paint = paintOf(look);
  const { parts, face } = headOf(look, paint);
  const head = new Group();
  head.position.y = 1.52;
  head.add(...parts);
  const arms: Parts['arms'] = [armOf(1, paint), armOf(-1, paint)];
  const root = new Group();
  root.add(head, ...arms, ...chestOf(look, paint));
  if (look.isGuard) {
    root.add(...shoulders(paint));
    arms[1].add(shieldOf(paint));
  }
  return { root, head, arms, face, paint };
}
