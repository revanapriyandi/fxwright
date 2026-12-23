// Puts the room on the screen and keeps it moving. React only tells it what is going on.
import { PMREMGenerator, Scene, Vector3 } from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

import type { Candles } from '@/api/types';

import { createBoard, type Notice } from './board';
import { clean } from './clean';
import { createCrew } from './crew';
import { roomOf } from './furniture';
import { createHologram, type Level } from './hologram';
import { handOver } from './handover';
import { createPapers } from './papers';
import { readPalette } from './palette';
import type { Emotion } from './face';
import type { Mood } from './poses';
import { FREE, type Guest, seatsOf } from './seats';
import { createVerdict, type Outcome } from './verdict';
import { createVotes } from './votes';
import {
  cameraFor,
  controlsFor,
  createEye,
  type Eye,
  follow,
  LOOK,
  onSight,
  rendererFor,
} from './view';

export interface Scenery {
  moods: Record<string, Mood>;
  emotions: Record<string, Emotion>;
  /** No decision is under way. Everybody is on duty, and some of them make their rounds. */
  isIdle: boolean;
  /** How far each of them is in the decision, without what they say at the table. */
  steps: Record<string, Mood>;
  /** Who is about to answer the owner. */
  asked: string[];
  /** Whom the camera leans towards a little. */
  speaker?: string;
  /** Whom the owner picked: the camera goes there. */
  focus: string | null;
  notice: Notice;
  candles?: Candles;
  levels: Level[];
  outcome: Outcome;
  /** The answer of everybody who gave one, by id. */
  votes: Record<string, string>;
}

export interface Stage extends Pick<Eye, 'zoom' | 'reset'> {
  seat: (guests: Guest[]) => void;
  show: (scenery: Scenery) => void;
  dispose: () => void;
}

/** Where the head of somebody is on the screen, in pixels, and how wide the screen is. */
export type Place = (id: string, x: number, y: number, width: number) => void;

const [HEAD, CHAIR] = [2.46, 1.35]; // how high the names float

/** Throws where the browser cannot draw in three dimensions. */
export function createStage(host: HTMLElement, place: Place): Stage {
  const isCalm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const palette = readPalette();
  const renderer = rendererFor(host);
  const scene = new Scene();
  const light = new PMREMGenerator(renderer);
  scene.environment = light.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = palette.isDark ? 0.35 : 0.6;
  const crew = createCrew(scene, palette);
  const [board, hologram] = [createBoard(palette), createHologram(palette)];
  const [verdict, votes] = [createVerdict(palette), createVotes(palette)];
  const papers = createPapers(palette);
  scene.add(
    ...roomOf(palette),
    ...[board.root, hologram.root, votes.root, verdict.mesh, papers.root],
  );

  const camera = cameraFor(host);
  const controls = controlsFor(camera, renderer.domElement);
  const eye = createEye(camera, controls);
  const resize = follow(host, renderer, camera);
  let scenery: Scenery | null = null;
  let time = 0;
  const point = new Vector3();

  const label = (): void => {
    const { clientWidth: width, clientHeight: height } = host;
    for (const { id, root } of crew.members()) {
      point
        .copy(root.position)
        .setY(id === FREE ? CHAIR : HEAD)
        .project(camera);
      place(id, ((point.x + 1) / 2) * width, ((1 - point.y) / 2) * height, width);
    }
  };
  const draw = (passed: number): void => {
    if (!scenery) return;
    if (!isCalm) {
      time += passed;
      crew.walks(scenery, time);
    }
    const star = crew.tick(scenery, time, passed);
    for (const one of [verdict, votes]) one.tick(passed);
    papers.tick(time);
    const picked = crew.members().find(({ id }) => id === scenery?.focus);
    if (picked) point.copy(picked.root.position).setY(1.75);
    else if (star && !isCalm)
      point.copy(LOOK).lerp(star.root.position, 0.12).setY(LOOK.y);
    eye.tick(passed, picked || (star && !isCalm) ? point : null);
    renderer.render(scene, camera);
    label();
  };
  const stop = onSight(host, draw);

  return {
    zoom: eye.zoom,
    reset: eye.reset,
    seat: (guests) => {
      const seats = seatsOf(guests);
      crew.seat(seats);
      votes.seat(seats);
    },
    show: (next) => {
      if (!isCalm) handOver(papers, crew.members(), [scenery, next], time);
      eye.focus(next.focus);
      scenery = next;
      board.show(next.notice);
      hologram.show(next.candles, next.levels);
      verdict.show(next.outcome);
      votes.show(next.votes);
    },
    dispose: () => {
      stop();
      eye.dispose();
      resize.disconnect();
      controls.dispose();
      clean(scene);
      light.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
