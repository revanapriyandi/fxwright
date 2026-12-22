import {
  type ReactElement,
  type ReactNode,
  Suspense,
  useEffect,
  useRef,
  useState,
} from 'react';

import { Placeholder } from '@/components/Placeholder';
import { takeTurn } from '@/lib/turns';

const AHEAD = '300px'; // starts a little before the panel scrolls into view

/** Draws a panel once it is in sight and its turn has come, and loads its code only then. */
export function Staged({ children }: { children: ReactNode }): ReactElement {
  const place = useRef<HTMLDivElement>(null);
  const [isOn, setOn] = useState(false);
  useEffect(() => {
    if (isOn || !place.current) return;
    let leave = (): void => undefined;
    const watch = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        watch.disconnect();
        leave = takeTurn(() => setOn(true));
      },
      { rootMargin: AHEAD },
    );
    watch.observe(place.current);
    return () => {
      watch.disconnect();
      leave();
    };
  }, [isOn]);
  if (isOn) return <Suspense fallback={<Placeholder />}>{children}</Suspense>;
  return (
    <div ref={place}>
      <Placeholder />
    </div>
  );
}
