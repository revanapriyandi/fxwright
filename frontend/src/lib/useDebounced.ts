import { useEffect, useState } from 'react';

const REST_MS = 200;

/** The value once it has stopped changing, so typing does not ask at every letter. */
export function useDebounced<T>(value: T): T {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), REST_MS);
    return () => clearTimeout(timer);
  }, [value]);
  return settled;
}
