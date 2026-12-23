import { type BufferGeometry, Mesh, MeshStandardMaterial } from 'three';

import type { Look } from './looks';

export interface Paint {
  skin: MeshStandardMaterial;
  /** Of body and arms. The same as the skin for robots. */
  cloth: MeshStandardMaterial;
  dark: MeshStandardMaterial;
  trim: MeshStandardMaterial;
  /** Shines, and shows how the robot feels. */
  glow: MeshStandardMaterial;
}

export const paintOf = ({ shell, accent, shirt }: Look): Paint => ({
  skin: new MeshStandardMaterial({ color: shell, roughness: shirt ? 0.7 : 0.32 }),
  cloth: new MeshStandardMaterial({
    color: shirt ?? shell,
    roughness: shirt ? 0.8 : 0.32,
  }),
  dark: new MeshStandardMaterial({
    color: shirt ? accent : '#0b111c',
    roughness: shirt ? 0.8 : 0.15,
  }),
  trim: new MeshStandardMaterial({ color: shirt ? shell : accent, roughness: 0.45 }),
  glow: new MeshStandardMaterial({ color: accent, emissive: accent }),
});

export function part(
  geometry: BufferGeometry,
  paint: MeshStandardMaterial,
  at: [x: number, y: number, z: number],
): Mesh {
  const mesh = new Mesh(geometry, paint);
  mesh.position.set(...at);
  mesh.castShadow = true;
  return mesh;
}
