// What the talk came to. It lies on the table in front of everybody, like a signed paper.
import type { Mesh } from 'three';

import { createSheet, FONT } from './ink';
import type { Palette } from './palette';
import { TABLE } from './seats';

const SIZE: [number, number] = [1200, 372];
const PAD = 56;

export interface Outcome {
  /** Buy, sell, wait, or that they still talk. */
  title: string;
  arrow: 'up' | 'down' | null;
  /** Below the title, for example the volume or why nothing happened. */
  text: string;
  figures: { name: string; value: string }[];
  isOpen: boolean;
}

export interface Verdict {
  mesh: Mesh;
  show: (outcome: Outcome) => void;
  tick: (passed: number) => void;
}

function arrowOf(
  pen: CanvasRenderingContext2D,
  isUp: boolean,
  x: number,
  y: number,
): void {
  pen.beginPath();
  const tip = isUp ? -1 : 1;
  pen.moveTo(x, y - tip * 30);
  pen.lineTo(x, y + tip * 30);
  pen.moveTo(x - 24, y + tip * 6);
  pen.lineTo(x, y + tip * 30);
  pen.lineTo(x + 24, y + tip * 6);
  pen.lineWidth = 11;
  pen.lineCap = 'round';
  pen.lineJoin = 'round';
  pen.stroke();
}

function draw(pen: CanvasRenderingContext2D, outcome: Outcome, palette: Palette): void {
  const [wide, high] = SIZE;
  const { title, arrow, text, figures, isOpen } = outcome;
  pen.beginPath();
  pen.roundRect(6, 6, wide - 12, high - 12, 44);
  pen.globalAlpha = 0.93;
  pen.fillStyle = palette.card;
  pen.fill();
  pen.globalAlpha = 1;
  pen.strokeStyle = isOpen ? palette.border : palette.primary;
  pen.lineWidth = isOpen ? 5 : 8;
  pen.stroke();

  pen.fillStyle = palette.foreground;
  pen.strokeStyle = palette.primary;
  pen.font = `680 100px ${FONT}`;
  if (arrow) arrowOf(pen, arrow === 'up', PAD + 26, 112);
  pen.fillText(title, PAD + (arrow ? 78 : 0), 146, wide - 2 * PAD - 80);
  pen.fillStyle = palette['muted-foreground'];
  pen.font = `500 52px ${FONT}`;
  pen.fillText(text, PAD, 212, wide - 2 * PAD);

  const column = (wide - 2 * PAD) / Math.max(figures.length, 1);
  figures.forEach(({ name, value }, i) => {
    const x = PAD + i * column;
    pen.fillStyle = palette['muted-foreground'];
    pen.font = `500 42px ${FONT}`;
    pen.fillText(name, x, 276, column - 16);
    pen.fillStyle = palette.foreground;
    pen.font = `620 58px ${FONT}`;
    pen.fillText(value, x, 330, column - 16);
  });
}

export function createVerdict(palette: Palette): Verdict {
  const { mesh, write } = createSheet(3.5, SIZE);
  mesh.rotation.x = -0.62;
  mesh.position.set(0, TABLE.height + 0.5, 0.9);
  mesh.renderOrder = 3;
  mesh.scale.setScalar(0);
  let grown = 0;
  return {
    mesh,
    show: (outcome) => {
      const isNew = write(JSON.stringify(outcome), (pen) => draw(pen, outcome, palette));
      if (isNew && !outcome.isOpen) grown = 0.25; // it lands on the table once more
    },
    tick: (passed) => {
      grown += (1 - grown) * (1 - Math.exp(-6 * passed));
      const bounce = Math.sin(Math.min(grown, 1) * Math.PI) * 0.1;
      mesh.scale.setScalar(grown + bounce);
      mesh.position.y = TABLE.height + 0.5 + (1 - grown) * 0.7;
    },
  };
}
