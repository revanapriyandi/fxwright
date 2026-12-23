import { useTheme } from 'next-themes';
import { type RefObject, useEffect, useRef, useState } from 'react';

import type { Guest } from './seats';
import type { Scenery, Stage } from './stage';

const EDGE = 128; // pixels: half of a speech bubble, so none is cut off at the side

/** Builds the room once, and tells it about every change of the team and of its work. */
export function useStage(
  host: RefObject<HTMLDivElement | null>,
  guests: Guest[],
  scenery: Scenery,
): {
  labels: RefObject<Map<string, HTMLElement>>;
  hasFailed: boolean;
  zoom: (factor: number) => void;
  reset: () => void;
} {
  const labels = useRef(new Map<string, HTMLElement>());
  const stage = useRef<Stage | null>(null);
  const latest = useRef({ team: '', scenery });
  const [hasFailed, setHasFailed] = useState(false);
  const { resolvedTheme } = useTheme();
  const team = JSON.stringify(guests);

  useEffect(() => {
    let isGone = false;
    const place = (id: string, x: number, y: number, width: number): void => {
      const label = labels.current.get(id);
      if (!label) return;
      const shift = Math.min(Math.max(x, EDGE), Math.max(width - EDGE, EDGE)) - x;
      label.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`;
      label.style.setProperty('--shift', `${shift}px`);
      label.style.visibility = 'visible';
    };
    // The 3D library is large, so it loads only for those who open the room.
    import('./stage')
      .then(({ createStage }) => {
        if (isGone || !host.current) return;
        stage.current = createStage(host.current, place);
        stage.current.seat(JSON.parse(latest.current.team) as Guest[]);
        stage.current.show(latest.current.scenery);
      })
      .catch(() => setHasFailed(true));
    return () => {
      isGone = true;
      stage.current?.dispose();
      stage.current = null;
    };
  }, [host, resolvedTheme]);

  useEffect(() => {
    const isOther = latest.current.team !== team;
    latest.current = { team, scenery };
    if (isOther) stage.current?.seat(JSON.parse(team) as Guest[]);
    stage.current?.show(scenery);
  });

  return {
    labels,
    hasFailed,
    zoom: (factor) => stage.current?.zoom(factor),
    reset: () => stage.current?.reset(),
  };
}
