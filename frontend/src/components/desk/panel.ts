import { createContext, useContext } from 'react';

export type PanelData = Record<string, unknown>;

interface PanelSlot {
  data: PanelData | null;
  setData: (data: PanelData, title?: string) => void;
}

export const PanelContext = createContext<PanelSlot | null>(null);

/** What this one panel remembers, such as the market of an extra chart. */
export function usePanelData<T extends object>(
  first: () => T,
): [data: T, set: (data: T, title?: string) => void] {
  const slot = useContext(PanelContext);
  if (!slot) throw new Error('This panel is not on a desk');
  return [
    (slot.data as T | null) ?? first(),
    (data, title) => slot.setData(data as PanelData, title),
  ];
}
