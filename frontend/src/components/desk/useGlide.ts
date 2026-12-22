import { type RefObject, useMemo } from 'react';

const TIMING = { duration: 260, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' };

const panelsOf = (root: HTMLElement | null): HTMLElement[] => [
  ...(root?.querySelectorAll<HTMLElement>('[data-tabset]') ?? []),
];

export interface Glide {
  /** Remember where every panel is. Call it before a change. */
  remember: () => void;
  /** Let every panel move from there to its new place. */
  play: () => void;
}

/** Panels glide to their new places instead of jumping, so the eye can follow. */
export const useGlide = (root: RefObject<HTMLElement | null>): Glide =>
  useMemo(() => {
    const before = new Map<string, DOMRect>();
    return {
      remember: () => {
        before.clear();
        for (const el of panelsOf(root.current)) {
          before.set(el.dataset.tabsetId ?? '', el.getBoundingClientRect());
        }
      },
      play: () => {
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        // The new places are known once the browser has laid them out.
        requestAnimationFrame(() => {
          for (const el of panelsOf(root.current)) {
            const old = before.get(el.dataset.tabsetId ?? '');
            const now = el.getBoundingClientRect();
            if (!old) {
              el.animate([{ opacity: 0, transform: 'scale(0.96)' }, {}], TIMING);
              continue;
            }
            const [x, y] = [old.x - now.x, old.y - now.y];
            const [w, h] = [old.width / now.width, old.height / now.height];
            if (!x && !y && w === 1 && h === 1) continue;
            const from = `translate(${x}px, ${y}px) scale(${w}, ${h})`;
            el.animate(
              [{ transformOrigin: '0 0', transform: from }, { transformOrigin: '0 0' }],
              TIMING,
            );
          }
        });
      },
    };
  }, [root]);
