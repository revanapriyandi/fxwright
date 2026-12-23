// Every agent looks different, so that you know who speaks before you read the name.
import type { WorkerRole } from '@/api/types/team';

export interface Look {
  shell: string;
  accent: string;
  head: 'box' | 'round' | 'screen' | 'egg' | 'person';
  top:
    | 'antenna'
    | 'dish'
    | 'twins'
    | 'cap'
    | 'ears'
    | 'headset'
    | 'beanie'
    | 'crest'
    | 'hair';
  eyes: 'pills' | 'dots' | 'bar';
  /** Broad shoulders and a shield, for the one that guards the limits. */
  isGuard?: boolean;
  /** Only people wear one. */
  shirt?: string;
}

/** The owner picks one of these by its number, counted from 1. */
export const LOOKS: Look[] = [
  { shell: '#f3f6fc', accent: '#4f87f7', head: 'box', top: 'antenna', eyes: 'pills' },
  { shell: '#eefaff', accent: '#22b5da', head: 'round', top: 'dish', eyes: 'dots' },
  { shell: '#e6e0ff', accent: '#8b75f0', head: 'screen', top: 'twins', eyes: 'pills' },
  { shell: '#ffe3d6', accent: '#f27a4b', head: 'egg', top: 'cap', eyes: 'dots' },
  { shell: '#ffe2ef', accent: '#e8649f', head: 'round', top: 'ears', eyes: 'pills' },
  { shell: '#dcc7b0', accent: '#8d5f3e', head: 'box', top: 'headset', eyes: 'dots' },
  { shell: '#cfe6fb', accent: '#2f6fb5', head: 'screen', top: 'beanie', eyes: 'dots' },
  { shell: '#c6cedb', accent: '#5b3fd6', head: 'egg', top: 'crest', eyes: 'pills' },
];

// The two that are plain code are of dark metal, with one plain light instead of eyes.
const GIVEN: Record<'guard' | 'execute' | 'owner', Look> = {
  guard: {
    shell: '#3b4a66',
    accent: '#9fb4d8',
    head: 'box',
    top: 'crest',
    eyes: 'bar',
    isGuard: true,
  },
  execute: {
    shell: '#465063',
    accent: '#f0a35e',
    head: 'screen',
    top: 'headset',
    eyes: 'bar',
  },
  owner: {
    shell: '#d9a784',
    accent: '#2a2320',
    shirt: '#2f62d8',
    head: 'person',
    top: 'hair',
    eyes: 'dots',
  },
};

const FIRST = { research: 2, decide: 1, second: 3 };

/** `index` counts the agents of the same role. */
export function lookOf(role: WorkerRole, look: number, index: number): Look {
  if (role === 'guard' || role === 'execute' || role === 'owner') return GIVEN[role];
  const number = look || FIRST[role] + index;
  return LOOKS[(number - 1) % LOOKS.length];
}

/** The first one that nobody on the team has yet. The first two belong to the usual pair. */
export function freeLook(taken: number[]): number {
  const free = LOOKS.findIndex((_, i) => i >= 2 && !taken.includes(i + 1));
  return free < 0 ? 3 : free + 1;
}
