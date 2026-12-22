import { useEffect, useEffectEvent } from 'react';

import { createStore } from '@/lib/store';

export interface Shortcut {
  /** As shown: "?", "B", "Ctrl K", "Shift H". */
  keys: string;
  text: string;
  group: string;
  run: () => void;
}

const active = createStore<Shortcut[]>([]);
export const useAllShortcuts = active.use;

/** Single letters can get in the way of speech input, so they can be switched off. */
export const lettersOn = createStore(true, 'fxwright-letters');

/** Offers shortcuts as long as the component is on the screen. */
export function useShortcuts(list: Shortcut[]): void {
  const run = useEffectEvent((keys: string) =>
    list.find((one) => one.keys === keys)?.run(),
  );
  const names = JSON.stringify(list.map(({ keys, text, group }) => [keys, text, group]));
  useEffect(() => {
    const mine = (JSON.parse(names) as string[][]).map(([keys, text, group]) => ({
      keys,
      text,
      group,
      run: () => run(keys),
    }));
    active.set((all) => [...all, ...mine]);
    return () => active.set((all) => all.filter((one) => !mine.includes(one)));
  }, [names]);
}

const isTyping = (target: EventTarget | null): boolean =>
  target instanceof HTMLElement &&
  (target.isContentEditable || Boolean(target.closest('input, textarea, select')));

export function nameOf({
  key,
  ctrlKey,
  metaKey,
  shiftKey,
}: Pick<KeyboardEvent, 'key' | 'ctrlKey' | 'metaKey' | 'shiftKey'>): string {
  const letter = key.length === 1 ? key.toUpperCase() : key;
  if (ctrlKey || metaKey) return `Ctrl ${letter}`;
  return shiftKey && /^[A-Z]$/.test(letter) ? `Shift ${letter}` : letter;
}

/** Answers a key press, unless somebody types or a window is open. */
export function answer(event: KeyboardEvent): void {
  if (event.altKey || event.repeat) return;
  const keys = nameOf(event);
  const isPlain = !keys.startsWith('Ctrl');
  const isBusy =
    isTyping(event.target) || document.querySelector('[role=dialog], [role=menu]');
  if (isPlain && (isBusy || !lettersOn.get())) return;
  const found = active.get().findLast((one) => one.keys === keys);
  if (!found) return;
  event.preventDefault();
  found.run();
}
