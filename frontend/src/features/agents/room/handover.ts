// Who hands something to whom. It follows from what the bot reports, never from a script.
import { Vector3 } from 'three';

import type { Member } from './member';
import type { Papers } from './papers';
import type { Mood } from './poses';
import { TABLE } from './seats';
import type { Scenery } from './stage';

const HAND = 1.35; // how high somebody holds a sheet
const NEXT = 0.7; // seconds between two steps of the code, which really take milliseconds
const MIDDLE = new Vector3(0, TABLE.height + 0.45, 0.6);

const handsOf = ({ root }: Member): Vector3 => {
  const { x, z } = root.position;
  // In front of the body, towards the table.
  return new Vector3(x * 0.88, HAND, z * 0.88);
};

const isOver = (mood: Mood | undefined): boolean => mood === 'done' || mood === 'talking';

type By = (role: string) => Member[];

/** The decision goes onto the table, then through the hands of the two that are code. */
function decided(papers: Papers, by: By, { steps }: Scenery, time: number): void {
  const [[lead], [guard], [executor]] = [by('decide'), by('guard'), by('execute')];
  papers.send(handsOf(lead), MIDDLE, time);
  // With "wait" there is nothing to check and nothing to send.
  if (!guard || steps[guard.id] === 'skipped') return;
  papers.send(handsOf(lead), handsOf(guard), time + NEXT);
  if (executor && isOver(steps[executor.id])) {
    papers.send(handsOf(guard), handsOf(executor), time + 2 * NEXT);
  }
}

/** Compares two moments, and lets the sheets fly that went from one to another in between. */
export function handOver(
  papers: Papers,
  members: Member[],
  [before, after]: [Scenery | null, Scenery],
  time: number,
): void {
  if (!before) return;
  const by: By = (role) => members.filter(({ seat }) => seat.role === role);
  const finished = ({ id }: Member): boolean =>
    !isOver(before.steps[id]) && isOver(after.steps[id]);
  const send = (from: Member[], to: Member[]): void => {
    for (const giver of from) {
      for (const taker of to) papers.send(handsOf(giver), handsOf(taker), time);
    }
  };
  const isAsked = ({ id }: Member): boolean =>
    !before.asked.includes(id) && after.asked.includes(id);

  // The owner speaks: everybody who is going to answer gets the question.
  send(by('owner'), members.filter(isAsked));
  // The findings go to all who weigh them now, and a second opinion to the one who decides.
  send(by('research').filter(finished), [...by('decide'), ...by('second')]);
  send(by('second').filter(finished), by('decide'));
  if (by('decide').some(finished)) decided(papers, by, after, time);
}
