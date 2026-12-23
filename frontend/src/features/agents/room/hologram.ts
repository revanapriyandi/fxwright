// The market everybody talks about: its latest bars float over the table, with the prices that
// the decision is about.
import {
  BoxGeometry,
  Color,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  RingGeometry,
} from 'three';

import type { Candles } from '@/api/types';

import { BARS } from './bars';
import { createSheet, FONT, type Sheet } from './ink';
import type { Palette } from './palette';
import { TABLE } from './seats';

const [WIDTH, HEIGHT] = [3.1, 0.95];
const BOTTOM = TABLE.height + 0.34;
const STEP = WIDTH / BARS;
const BACK = -0.42; // behind the middle, so that the decision has room in front
const MOST = 4; // lines
const REACH = 1.5; // a price further away than so many heights of the chart is left out

/** A price that matters for the decision. */
export interface Level {
  name: string;
  price: number;
  colour: 'primary' | 'up' | 'down' | 'foreground';
}

export interface Hologram {
  root: Group;
  show: (candles: Candles | undefined, levels: Level[]) => void;
}

interface Line {
  bar: Mesh<BoxGeometry, MeshBasicMaterial>;
  sheet: Sheet;
}

function createLines(): Line[] {
  return Array.from({ length: MOST }, () => {
    const paint = new MeshBasicMaterial({ transparent: true, opacity: 0.85 });
    const sheet = createSheet(0.62, [300, 84]);
    return { bar: new Mesh(new BoxGeometry(WIDTH + 0.2, 0.012, 0.012), paint), sheet };
  });
}

/** The lowest and the highest price that has to fit, or nothing without bars. */
function rangeOf({ high, low }: Candles, levels: Level[]): [number, number] {
  const [bottom, top] = [Math.min(...low), Math.max(...high)];
  const room = (top - bottom) * REACH;
  const near = levels
    .map(({ price }) => price)
    .filter((price) => price > bottom - room && price < top + room);
  return [Math.min(bottom, ...near), Math.max(top, ...near)];
}

function lastOf({ time, open, high, low, close }: Candles): Candles {
  const last = (values: number[]): number[] => values.slice(-BARS);
  return {
    ...{ time: last(time), open: last(open), close: last(close) },
    ...{ high: last(high), low: last(low) },
  };
}

export function createHologram(palette: Palette): Hologram {
  const root = new Group();
  const cube = new BoxGeometry(1, 1, 1);
  const material = new MeshBasicMaterial({ transparent: true, opacity: 0.92 });
  const [bodies, wicks] = [0, 1].map(() => new InstancedMesh(cube, material, BARS));
  const lines = createLines();
  const base = new Mesh(
    new RingGeometry(0.97, 1, 96),
    new MeshBasicMaterial({ color: palette.primary, transparent: true, opacity: 0.6 }),
  );
  base.rotation.x = -Math.PI / 2;
  base.scale.set(1.9, 0.6, 1);
  base.position.set(0, TABLE.height + 0.06, -BACK);
  root.position.z = BACK;
  root.add(bodies, wicks, base, ...lines.flatMap(({ bar, sheet }) => [bar, sheet.mesh]));
  const [rising, falling] = [new Color(palette.up), new Color(palette.down)];
  const matrix = new Matrix4();

  const bars = (candles: Candles, heightOf: (price: number) => number): void => {
    const { open, high, low, close } = candles;
    close.forEach((end, i) => {
      const x = (i - (close.length - 1) / 2) * STEP;
      const put = (
        mesh: InstancedMesh,
        [a, b]: [number, number],
        width: number,
      ): void => {
        const [y1, y2] = [heightOf(a), heightOf(b)];
        matrix.makeScale(width, Math.max(Math.abs(y2 - y1), 0.012), width);
        matrix.setPosition(x, (y1 + y2) / 2, 0);
        mesh.setMatrixAt(i, matrix);
        mesh.setColorAt(i, end >= open[i] ? rising : falling);
      };
      put(bodies, [open[i], end], STEP * 0.62);
      put(wicks, [high[i], low[i]], STEP * 0.12);
    });
    for (const mesh of [bodies, wicks]) {
      mesh.count = close.length;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.computeBoundingSphere();
    }
  };
  const mark = ({ bar, sheet }: Line, level: Level | undefined, y: number): void => {
    const isShown =
      level !== undefined && y >= BOTTOM - 0.01 && y <= BOTTOM + HEIGHT + 0.01;
    bar.visible = isShown;
    sheet.mesh.visible = isShown;
    if (!level) return;
    const colour = palette[level.colour];
    bar.material.color.set(colour);
    bar.position.y = y;
    sheet.mesh.position.set(WIDTH / 2 + 0.44, y, 0);
    sheet.write(level.name + colour, (pen) => {
      pen.fillStyle = colour;
      pen.font = `620 52px ${FONT}`;
      pen.fillText(level.name, 8, 60, 284);
    });
  };

  return {
    root,
    show: (all, levels) => {
      const candles = all?.close.length ? lastOf(all) : null;
      const [bottom, top] = candles ? rangeOf(candles, levels) : [0, 1];
      const heightOf = (price: number): number =>
        BOTTOM + ((price - bottom) / (top - bottom || 1)) * HEIGHT;
      if (candles) bars(candles, heightOf);
      root.visible = candles !== null;
      lines.forEach((line, i) => mark(line, levels[i], heightOf(levels[i]?.price ?? 0)));
    },
  };
}
