import type { Probe, TradingPlan, Values } from '@/api/types';

import type { About } from './about';

const KEY = 'fxwright-setup';

/** What the setup remembers when the page is left. Keys and passwords are never among it. */
export interface Kept {
  index: number;
  values: Values;
  probe: Probe | null;
  about: About;
  plan: TradingPlan | null;
  rules: string;
}

export function recall(): Kept | null {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? 'null') as Kept | null;
  } catch {
    return null;
  }
}

export function keep(update: Partial<Kept>): void {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...recall(), ...update }));
  } catch {
    // A private window may refuse. The setup then simply starts at the beginning next time.
  }
}

export const forget = (): void => localStorage.removeItem(KEY);
