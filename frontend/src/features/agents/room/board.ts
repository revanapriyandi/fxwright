// The screen on the wall. What it says is drawn as a picture, so it belongs to the room.
import {
  CanvasTexture,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  SRGBColorSpace,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

import type { Palette } from './palette';

const [WIDE, HIGH] = [1200, 420];
const FONT = "'Geist Variable', 'Segoe UI', sans-serif";

export interface Notice {
  title: string;
  price: string;
  /** What is going on, or what was decided. */
  text: string;
  /** One piece per member of the team, filled when it is done. */
  track: ('open' | 'busy' | 'done' | 'failed')[];
}

export interface Board {
  root: Group;
  show: (notice: Notice) => void;
}

function draw(pen: CanvasRenderingContext2D, notice: Notice, palette: Palette): void {
  const { title, price, text, track } = notice;
  pen.fillStyle = palette.card;
  pen.fillRect(0, 0, WIDE, HIGH);
  pen.textBaseline = 'alphabetic';
  pen.fillStyle = palette.foreground;
  pen.font = `650 104px ${FONT}`;
  pen.fillText(title, 64, 150);
  pen.textAlign = 'right';
  pen.font = `500 72px ${FONT}`;
  pen.fillText(price, WIDE - 64, 146, 520);
  pen.textAlign = 'left';
  pen.fillStyle = palette['muted-foreground'];
  pen.font = `500 58px ${FONT}`;
  pen.fillText(text, 64, 264, WIDE - 128);
  const width = (WIDE - 128 + 16) / Math.max(track.length, 1) - 16;
  const colours = {
    open: palette.border,
    busy: palette.primary,
    done: palette.primary,
    failed: palette.warn,
  };
  track.forEach((state, i) => {
    const x = 64 + i * (width + 16);
    pen.fillStyle = palette.border;
    pen.beginPath();
    pen.roundRect(x, 334, width, 18, 9);
    pen.fill();
    pen.fillStyle = colours[state];
    pen.beginPath();
    pen.roundRect(x, 334, width * (state === 'busy' ? 0.5 : 1), 18, 9);
    pen.fill();
  });
}

export function createBoard(palette: Palette): Board {
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [WIDE, HIGH];
  const pen = canvas.getContext('2d');
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  const root = new Group();
  const frame = new Mesh(
    new RoundedBoxGeometry(6.3, 2.32, 0.12, 4, 0.08),
    new MeshStandardMaterial({
      color: palette.isDark ? '#26344b' : '#b9c6db',
      roughness: 0.5,
    }),
  );
  const face = new Mesh(
    new PlaneGeometry(6.1, 6.1 * (HIGH / WIDE)),
    new MeshBasicMaterial({ map: texture, toneMapped: false }),
  );
  face.position.z = 0.065;
  root.add(frame, face);
  root.position.set(0, 3.95, -5.2);
  let last = '';
  return {
    root,
    show: (notice) => {
      const key = JSON.stringify(notice);
      if (key === last || !pen) return;
      last = key;
      draw(pen, notice, palette);
      texture.needsUpdate = true;
    },
  };
}
