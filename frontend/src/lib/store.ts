import { useSyncExternalStore } from 'react';

export interface Store<T> {
  get: () => T;
  set: (next: T | ((old: T) => T)) => void;
  use: () => T;
}

/** One value for the whole page. With a name it is remembered in the browser. */
export function createStore<T>(first: T, name?: string): Store<T> {
  let value = first;
  if (name) {
    try {
      value = (JSON.parse(localStorage.getItem(name) ?? 'null') as T | null) ?? first;
    } catch {
      value = first;
    }
  }
  const listeners = new Set<() => void>();
  const get = (): T => value;
  return {
    get,
    set: (next) => {
      value = typeof next === 'function' ? (next as (old: T) => T)(value) : next;
      if (name) localStorage.setItem(name, JSON.stringify(value));
      listeners.forEach((tell) => tell());
    },
    use: () =>
      useSyncExternalStore((tell) => {
        listeners.add(tell);
        return () => listeners.delete(tell);
      }, get),
  };
}
