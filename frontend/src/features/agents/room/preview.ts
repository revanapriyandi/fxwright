// One robot alone, turning slowly: how an agent will look in the room.
import { DirectionalLight, PerspectiveCamera, PMREMGenerator, Scene } from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

import { clean } from './clean';
import type { Emotion } from './face';
import type { Look } from './looks';
import { readPalette } from './palette';
import { createRobot, type Robot } from './robot';
import { onSight, rendererFor } from './view';

const SHOWN: Emotion[] = [
  ...(['happy', 'curious', 'confident', 'surprised'] as const),
  ...(['doubtful', 'annoyed', 'worried', 'sad'] as const),
];

export interface Preview {
  show: (look: Look) => void;
  dispose: () => void;
}

export function createPreview(host: HTMLElement): Preview {
  const { clientWidth: width, clientHeight: height } = host;
  const renderer = rendererFor(host);
  renderer.setSize(width, height, false);
  renderer.domElement.style.pointerEvents = 'none';
  const scene = new Scene();
  const light = new PMREMGenerator(renderer);
  scene.environment = light.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.55;
  const sun = new DirectionalLight('#ffffff', 1.4);
  sun.position.set(2, 4, 4);
  scene.add(sun);
  const camera = new PerspectiveCamera(30, width / Math.max(height, 1), 0.1, 20);
  camera.position.set(0, 1.75, 4.6);
  camera.lookAt(0, 1.43, 0);
  let robot: Robot | null = null;
  let time = 0;
  const stop = onSight(host, (passed) => {
    time += passed;
    if (!robot) return;
    const emotion = SHOWN[Math.floor(time / 2.6) % SHOWN.length];
    robot.tick(time, passed, { mood: 'waiting', emotion, gaze: 0 });
    robot.root.rotation.y = Math.sin(time * 0.6) * 0.5;
    renderer.render(scene, camera);
  });

  return {
    show: (look) => {
      if (robot) {
        scene.remove(robot.root);
        clean(robot.root);
      }
      robot = createRobot(look, readPalette().warn, 0);
      scene.add(robot.root);
    },
    dispose: () => {
      stop();
      clean(scene);
      light.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
