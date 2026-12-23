// Work that goes from hand to hand: a sheet flies from whoever finished to whoever needs it.
import { Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, Vector3 } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

import type { Palette } from './palette';

const SECONDS = 0.95; // of one flight
const MOST = 14;

interface Sheet {
  root: Group;
  from: Vector3;
  to: Vector3;
  /** When it leaves. Below zero: it is free. */
  starts: number;
}

export interface Papers {
  root: Group;
  send: (from: Vector3, to: Vector3, starts: number) => void;
  tick: (time: number) => void;
}

function createSheet({ primary }: Palette): Group {
  const sheet = new Group();
  const page = new Mesh(
    new RoundedBoxGeometry(0.3, 0.38, 0.02, 2, 0.01),
    new MeshStandardMaterial({
      color: '#ffffff',
      emissive: primary,
      emissiveIntensity: 0.25,
    }),
  );
  page.castShadow = true;
  const ink = new MeshBasicMaterial({ color: primary });
  const lines = [0.1, 0.03, -0.04, -0.11].map((y, i) => {
    const line = new Mesh(
      new RoundedBoxGeometry(i === 3 ? 0.11 : 0.2, 0.024, 0.012, 1, 0.004),
      ink,
    );
    line.position.set(i === 3 ? -0.045 : 0, y, 0.012);
    return line;
  });
  sheet.add(page, ...lines);
  sheet.visible = false;
  return sheet;
}

export function createPapers(palette: Palette): Papers {
  const root = new Group();
  const sheets: Sheet[] = Array.from({ length: MOST }, () => {
    const sheet = createSheet(palette);
    root.add(sheet);
    return { root: sheet, from: new Vector3(), to: new Vector3(), starts: -1 };
  });
  return {
    root,
    send: (from, to, starts) => {
      const free = sheets.find((one) => one.starts < 0);
      if (!free) return;
      free.from.copy(from);
      free.to.copy(to);
      free.starts = starts;
    },
    tick: (time) => {
      for (const sheet of sheets) {
        if (sheet.starts < 0) continue;
        const share = (time - sheet.starts) / SECONDS;
        sheet.root.visible = share > 0 && share < 1;
        if (share >= 1) sheet.starts = -1;
        if (!sheet.root.visible) continue;
        const eased = share * share * (3 - 2 * share);
        sheet.root.position.lerpVectors(sheet.from, sheet.to, eased);
        sheet.root.position.y += Math.sin(share * Math.PI) * 0.85;
        sheet.root.rotation.set(
          -0.35,
          share * Math.PI * 2,
          Math.sin(share * Math.PI) * 0.35,
        );
        // It grows out of one hand and vanishes into the other.
        sheet.root.scale.setScalar(Math.min(share * 6, (1 - share) * 6, 1));
      }
    },
  };
}
