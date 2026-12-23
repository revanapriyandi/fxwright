// How a robot gets from its chair to another place: out beside the chair, round the table on a
// path behind the chairs, and in again. Nobody walks through the table.
import { CatmullRomCurve3, Vector3 } from 'three';

import type { Seat } from './seats';

export interface Spot {
  x: number;
  z: number;
  turn: number;
}

type Point = Pick<Spot, 'x' | 'z'>;

const PATH = { x: 5.1, z: 3.75 };
const BESIDE = 0.78; // from the middle of a chair to its side
const STEP = Math.PI / 12;

/** Where newcomers come in. */
export const DOOR: Spot = { x: -7.6, z: -2.6, turn: 1.2 };

/** Places worth going to. The wall screen comes first, that is where the news is. */
export const SPOTS: Spot[] = [
  { x: -2.3, z: -4.3, turn: 2.75 },
  { x: 2.1, z: -4.3, turn: -2.75 },
  { x: -3.4, z: 3.9, turn: 2.6 },
  { x: 3.6, z: 3.9, turn: -2.5 },
  { x: -5.9, z: -0.6, turn: 1.4 },
];

const angleOf = ({ x, z }: Point): number => Math.atan2(-z / PATH.z, x / PATH.x);
const onPath = (angle: number): Point => ({
  x: Math.cos(angle) * PATH.x,
  z: -Math.sin(angle) * PATH.z,
});

/** The shorter way round, between minus and plus half a turn. */
export const nearest = (difference: number): number =>
  Math.atan2(Math.sin(difference), Math.cos(difference));

const beside = ({ x, z, turn }: Seat, side: number): Point => ({
  x: x + Math.cos(turn) * BESIDE * side,
  z: z - Math.sin(turn) * BESIDE * side,
});

/** A smooth way without corners. `seat` is the chair it leaves or comes back to. */
export function pathOf(from: Point, to: Point, seat: Seat): CatmullRomCurve3 {
  const start = angleOf(from);
  const way = nearest(angleOf(to) - start);
  const steps = Math.max(Math.ceil(Math.abs(way) / STEP), 1);
  const round = Array.from({ length: steps + 1 }, (_, i) =>
    onPath(start + (way * i) / steps),
  );
  const isAt = (point: Point): boolean =>
    !seat.stands && Math.hypot(point.x - seat.x, point.z - seat.z) < 0.4;
  // Seen from the chair, a growing angle leads to its right-hand side.
  const side = way > 0 ? 1 : -1;
  const points = [
    { x: from.x, z: from.z },
    ...(isAt(from) ? [beside(seat, side)] : []),
    // The first and the last one would only be a detour when there are others.
    ...(steps > 2 ? round.slice(1, -1) : round),
    ...(isAt(to) ? [beside(seat, -side)] : []),
    to,
  ];
  return new CatmullRomCurve3(
    points.map(({ x, z }) => new Vector3(x, 0, z)),
    false,
    'centripetal',
  );
}
