// The room itself: floor, table, chairs, the console of the executor, and the light.
import {
  CircleGeometry,
  CylinderGeometry,
  DirectionalLight,
  Group,
  HemisphereLight,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  type Object3D,
  PointLight,
  RingGeometry,
  TorusGeometry,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

import type { Palette } from './palette';
import { type Seat, TABLE } from './seats';

const flat = (mesh: Mesh, y: number): Mesh => {
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = y;
  return mesh;
};

function floorOf({ isDark, border, muted, primary }: Palette): Object3D[] {
  const floor = flat(
    new Mesh(
      new CircleGeometry(9.5, 72),
      new MeshStandardMaterial({ color: isDark ? '#0d1522' : muted, roughness: 0.75 }),
    ),
    0,
  );
  floor.receiveShadow = true;
  const rings = [6.7, 9.42].map((radius, i) =>
    flat(
      new Mesh(
        new RingGeometry(radius, radius + (i ? 0.05 : 0.025), 96),
        new MeshBasicMaterial({ color: i ? primary : border }),
      ),
      0.004,
    ),
  );
  return [floor, ...rings];
}

function tableOf({ isDark, primary }: Palette): Object3D[] {
  const wood = new MeshStandardMaterial({
    color: isDark ? '#1b2739' : '#ffffff',
    roughness: 0.5,
  });
  const top = new Mesh(new CylinderGeometry(1, 0.97, 0.09, 96), wood);
  top.scale.set(TABLE.x, 1, TABLE.z);
  top.position.y = TABLE.height;
  const foot = new Mesh(new CylinderGeometry(0.45, 0.75, 0.82, 48), wood);
  foot.scale.set(2, 1, 1);
  foot.position.y = 0.41;
  const edge = flat(
    new Mesh(
      new TorusGeometry(1, 0.008, 8, 128),
      new MeshBasicMaterial({ color: primary }),
    ),
    TABLE.height + 0.045,
  );
  edge.scale.set(TABLE.x * 0.985, TABLE.z * 0.985, 1);
  for (const mesh of [top, foot]) {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
  }
  return [top, foot, edge];
}

/** Stands behind or below its owner, and looks the same way. */
export function placeOf(seat: Seat, { isDark, primary }: Palette): Group {
  const cloth = new MeshStandardMaterial({
    color: isDark ? '#26344b' : '#cfd9ea',
    roughness: 0.8,
  });
  const place = new Group();
  const add = (mesh: Mesh, y: number, z: number): void => {
    mesh.position.set(0, y, z);
    mesh.castShadow = true;
    place.add(mesh);
  };
  if (seat.stands) {
    const screen = new MeshBasicMaterial({ color: primary });
    add(new Mesh(new RoundedBoxGeometry(1.15, 0.92, 0.42, 4, 0.08), cloth), 0.46, 0.72);
    add(new Mesh(new RoundedBoxGeometry(0.85, 0.03, 0.22, 2, 0.01), screen), 0.93, 0.72);
  } else {
    add(new Mesh(new RoundedBoxGeometry(0.86, 0.95, 0.13, 4, 0.06), cloth), 1.02, -0.4);
    add(new Mesh(new RoundedBoxGeometry(0.82, 0.12, 0.74, 4, 0.05), cloth), 0.46, -0.05);
    add(new Mesh(new CylinderGeometry(0.05, 0.05, 0.42), cloth), 0.21, -0.05);
    add(new Mesh(new CylinderGeometry(0.34, 0.38, 0.04, 28), cloth), 0.02, -0.05);
  }
  place.position.set(seat.x, 0, seat.z);
  place.rotation.y = seat.turn;
  return place;
}

function lightsOf({ isDark, primary }: Palette): Object3D[] {
  const sky = new HemisphereLight('#dfe9ff', '#1a2333', isDark ? 0.7 : 1.5);
  const sun = new DirectionalLight('#ffffff', isDark ? 1.5 : 2.2);
  sun.position.set(4, 9, 6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.radius = 5;
  const { camera } = sun.shadow;
  Object.assign(camera, { left: -8, right: 8, top: 7, bottom: -7, far: 25 });
  camera.updateProjectionMatrix();
  // The chart over the table lights up the faces around it.
  const chart = new PointLight(primary, isDark ? 14 : 5, 7);
  chart.position.set(0, 1.9, 0.2);
  return [sky, sun, chart];
}

export const roomOf = (palette: Palette): Object3D[] => [
  ...floorOf(palette),
  ...tableOf(palette),
  ...lightsOf(palette),
];
