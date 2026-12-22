import { useEffect, useState } from 'react';

const read = (): number => Math.floor(Date.now() / 1000);

/** The current time in seconds, refreshed every second. */
export function useNow(): number {
  const [now, setNow] = useState(read);
  useEffect(() => {
    const timer = setInterval(() => setNow(read()), 1000);
    return () => clearInterval(timer);
  }, []);
  return now;
}
