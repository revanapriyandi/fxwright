// The eye of the room: what draws it, from where, and how far it may be turned.
import {
  ACESFilmicToneMapping,
  PCFSoftShadowMap,
  PerspectiveCamera,
  Vector3,
  WebGLRenderer,
} from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const VIEW = { x: 0, y: 6.4, z: 9.1 };
export const LOOK = new Vector3(0, 1.75, -0.6);

export function cameraFor(host: HTMLElement): PerspectiveCamera {
  const camera = new PerspectiveCamera(42, 1, 0.1, 60);
  const aspect = host.clientWidth / Math.max(host.clientHeight, 1);
  const away = Math.max(1.55 / aspect, 1); // a narrow screen needs more distance
  camera.position.set(VIEW.x, VIEW.y * away, VIEW.z * away);
  return camera;
}

export function controlsFor(
  camera: PerspectiveCamera,
  canvas: HTMLElement,
): OrbitControls {
  const controls = new OrbitControls(camera, canvas);
  controls.target.copy(LOOK);
  controls.enableDamping = true;
  controls.enablePan = false;
  controls.enableZoom = false; // done below, so that it glides
  controls.minAzimuthAngle = -1.5;
  controls.maxAzimuthAngle = 1.5;
  controls.minPolarAngle = 0.35;
  controls.maxPolarAngle = 1.42;
  return controls;
}

export function rendererFor(host: HTMLElement): WebGLRenderer {
  const renderer = new WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFSoftShadowMap;
  renderer.domElement.setAttribute('aria-hidden', 'true');
  renderer.domElement.className = 'absolute inset-0 size-full cursor-grab touch-pan-y';
  host.prepend(renderer.domElement);
  return renderer;
}

/** Keeps the picture as large as its panel. */
export function follow(
  host: HTMLElement,
  renderer: WebGLRenderer,
  camera: PerspectiveCamera,
): ResizeObserver {
  const resize = new ResizeObserver(() => {
    const { clientWidth: width, clientHeight: height } = host;
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  });
  resize.observe(host);
  return resize;
}

/** Calls `draw` for every picture, but only while somebody can see it. Returns how to stop. */
export function onSight(host: HTMLElement, draw: (passed: number) => void): () => void {
  let [frame, last] = [0, 0];
  const loop = (now: number): void => {
    frame = requestAnimationFrame(loop);
    // After a pause everything goes on from where it was, without a leap.
    draw(Math.min((now - last) / 1000, 0.05));
    last = now;
  };
  const sight = new IntersectionObserver(([{ isIntersecting }]) => {
    cancelAnimationFrame(frame);
    if (isIntersecting) frame = requestAnimationFrame(loop);
  });
  sight.observe(host);
  return () => {
    cancelAnimationFrame(frame);
    sight.disconnect();
  };
}

const [NEAREST, FARTHEST] = [2.6, 1.35]; // in the room, and as a multiple of the usual distance
const CLOSE = 4.4; // for a look at one of them

export interface Eye {
  /** Below 1 comes closer. */
  zoom: (factor: number) => void;
  reset: () => void;
  /** Looks at a point, or back at the whole room. Asking twice changes nothing. */
  focus: (id: string | null) => void;
  tick: (passed: number, point: Vector3 | null) => void;
  dispose: () => void;
}

/** Moves closer and back without jumps: with the wheel, two fingers, buttons, or to one agent. */
export function createEye(camera: PerspectiveCamera, controls: OrbitControls): Eye {
  const canvas = controls.domElement as HTMLElement;
  const home = camera.position.clone();
  const usual = home.distanceTo(LOOK);
  let wish = usual;
  let isGoingHome = false;
  let focused: string | null = null;
  const fingers = new Map<number, [number, number]>();
  const spread = (): number => {
    const [a, b] = [...fingers.values()];
    return Math.hypot(a[0] - b[0], a[1] - b[1]);
  };
  const zoom = (factor: number): void => {
    wish = Math.min(Math.max(wish * factor, NEAREST), usual * FARTHEST);
    isGoingHome = false;
  };
  const events = new AbortController();
  const { signal } = events;
  canvas.addEventListener(
    'wheel',
    (event) => {
      event.preventDefault();
      zoom(Math.exp(event.deltaY * 0.0012));
    },
    { signal, passive: false },
  );
  const release = ({ pointerId }: PointerEvent): boolean => fingers.delete(pointerId);
  canvas.addEventListener(
    'pointerdown',
    ({ pointerId, clientX, clientY }) => {
      isGoingHome = false;
      fingers.set(pointerId, [clientX, clientY]);
    },
    { signal },
  );
  canvas.addEventListener(
    'pointermove',
    ({ pointerId, clientX, clientY }) => {
      if (!fingers.has(pointerId)) return;
      const before = fingers.size === 2 ? spread() : 0;
      fingers.set(pointerId, [clientX, clientY]);
      if (before) zoom(before / Math.max(spread(), 1));
    },
    { signal },
  );
  for (const name of ['pointerup', 'pointercancel', 'pointerleave'] as const) {
    canvas.addEventListener(name, release, { signal });
  }

  const offset = new Vector3();
  return {
    zoom,
    reset: () => {
      wish = usual;
      isGoingHome = true;
    },
    focus: (id) => {
      if (id === focused) return;
      focused = id;
      wish = id ? CLOSE : usual;
    },
    tick: (passed, point) => {
      const share = 1 - Math.exp(-4 * passed);
      controls.target.lerp(point ?? LOOK, share * 0.6);
      if (isGoingHome) camera.position.lerp(home, share);
      offset.copy(camera.position).sub(controls.target);
      const distance = offset.length();
      offset.setLength(distance + (wish - distance) * share);
      camera.position.copy(controls.target).add(offset);
      controls.update();
    },
    dispose: () => events.abort(),
  };
}
