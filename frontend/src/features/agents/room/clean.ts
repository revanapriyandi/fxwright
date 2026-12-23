import { type Material, Mesh, type Object3D } from 'three';

type Painted = Material & { map?: { dispose: () => void } | null };

/** Gives the memory of the graphics card back. */
export function clean(root: Object3D): void {
  root.traverse((one) => {
    if (!(one instanceof Mesh)) return;
    const { geometry, material } = one as Mesh;
    geometry.dispose();
    for (const each of [material].flat() as Painted[]) {
      each.map?.dispose();
      each.dispose();
    }
  });
}
