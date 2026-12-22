import { createStore } from '@/lib/store';

import type { Drawing } from './types';

/** Drawings belong to a market, so every chart of that market shows them. */
export const drawings = createStore<Partial<Record<string, Drawing[]>>>(
  {},
  'fxwright-drawings',
);

const change = (symbol: string, edit: (list: Drawing[]) => Drawing[]): void =>
  drawings.set((all) => ({ ...all, [symbol]: edit(all[symbol] ?? []) }));

export const addDrawing = (symbol: string, drawing: Omit<Drawing, 'id'>): void =>
  change(symbol, (list) => [...list, { ...drawing, id: crypto.randomUUID() }]);

export const removeDrawing = (symbol: string, id: string): void =>
  change(symbol, (list) => list.filter((drawing) => drawing.id !== id));

export const clearDrawings = (symbol: string): void => change(symbol, () => []);
