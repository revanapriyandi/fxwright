// Thinking, made visible: pieces of the evidence circle around the head and are weighed.
import { BoxGeometry, Group, Mesh, MeshBasicMaterial } from 'three';

const PIECES = 7;

export interface Halo {
  root: Group;
  tick: (time: number, passed: number, isThinking: boolean) => void;
}

export function createHalo(colour: string): Halo {
  const root = new Group();
  root.position.y = 1.86;
  root.rotation.z = 0.14;
  const paint = new MeshBasicMaterial({ color: colour, transparent: true, opacity: 0 });
  const pieces = Array.from({ length: PIECES }, (_, i) => {
    // Like the bars of a chart: each of another height.
    const piece = new Mesh(
      new BoxGeometry(0.045, 0.07 + ((i * 3) % 5) * 0.03, 0.045),
      paint,
    );
    root.add(piece);
    return piece;
  });
  let size = 0;
  return {
    root,
    tick: (time, passed, isThinking) => {
      size += ((isThinking ? 1 : 0) - size) * (1 - Math.exp(-5 * passed));
      root.visible = size > 0.02;
      if (!root.visible) return;
      paint.opacity = size * 0.9;
      pieces.forEach((piece, i) => {
        const angle = time * 1.7 + (i / PIECES) * Math.PI * 2;
        const away = 0.35 + size * 0.3;
        piece.position.set(
          Math.cos(angle) * away,
          Math.sin(time * 2.4 + i) * 0.06,
          Math.sin(angle) * away,
        );
        piece.rotation.y = -angle;
      });
    },
  };
}
