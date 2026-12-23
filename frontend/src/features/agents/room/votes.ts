// Before everybody who has spoken lies a card with the answer, so nobody has to remember it.
import { Group } from 'three';

import { createSheet, FONT, type Sheet } from './ink';
import type { Palette } from './palette';
import type { Seat } from './seats';

const SIZE: [number, number] = [320, 120];
const INWARD = 0.62; // from the chair towards the middle
const HEIGHT = 0.925;

interface Card {
  sheet: Sheet;
  isShown: boolean;
}

export interface Votes {
  root: Group;
  seat: (seats: Seat[]) => void;
  show: (votes: Record<string, string>) => void;
  tick: (passed: number) => void;
}

export function createVotes(palette: Palette): Votes {
  const root = new Group();
  const cards = new Map<string, Card>();
  const cardOf = (id: string): Card => {
    const known = cards.get(id);
    if (known) return known;
    const sheet = createSheet(0.78, SIZE);
    sheet.mesh.rotation.x = -Math.PI / 2 + 0.35;
    sheet.mesh.scale.setScalar(0);
    root.add(sheet.mesh);
    const card = { sheet, isShown: false };
    cards.set(id, card);
    return card;
  };
  return {
    root,
    seat: (seats) => {
      for (const { id, x, z, stands } of seats) {
        if (!stands) {
          cardOf(id).sheet.mesh.position.set(x * INWARD, HEIGHT + 0.12, z * INWARD);
        }
      }
    },
    show: (votes) => {
      for (const [id, card] of cards) {
        const text = votes[id];
        card.isShown = Boolean(text);
        if (!text) continue;
        card.sheet.write(text, (pen) => {
          pen.beginPath();
          pen.roundRect(4, 4, SIZE[0] - 8, SIZE[1] - 8, 40);
          pen.fillStyle = palette.card;
          pen.fill();
          pen.strokeStyle = palette.primary;
          pen.lineWidth = 6;
          pen.stroke();
          pen.fillStyle = palette.foreground;
          pen.textAlign = 'center';
          pen.font = `620 56px ${FONT}`;
          pen.fillText(text, SIZE[0] / 2, 80, SIZE[0] - 40);
        });
      }
    },
    tick: (passed) => {
      const share = 1 - Math.exp(-8 * passed);
      for (const { sheet, isShown } of cards.values()) {
        const { scale } = sheet.mesh;
        scale.setScalar(scale.x + ((isShown ? 1 : 0) - scale.x) * share);
      }
    },
  };
}
