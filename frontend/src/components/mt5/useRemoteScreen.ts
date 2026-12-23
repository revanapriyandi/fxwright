import {
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
  type WheelEvent,
} from 'react';

import { post } from '@/api/client';

const PAUSE = 250;
const LOOKING_PAUSE = 1000; // enough to follow the prices, and light on the line
const MOVE_PAUSE = 80;
const SPECIAL = new Set([
  'Backspace',
  'Tab',
  'Enter',
  'Escape',
  'PageUp',
  'PageDown',
  'End',
  'Home',
  'ArrowLeft',
  'ArrowUp',
  'ArrowRight',
  'ArrowDown',
  'Delete',
]);

function placeOf(event: MouseEvent<HTMLElement>): { x: number; y: number } {
  const box = event.currentTarget.getBoundingClientRect();
  return {
    x: (event.clientX - box.left) / box.width,
    y: (event.clientY - box.top) / box.height,
  };
}

/** The picture of a screen elsewhere, and a way to press and type there. */
export function useRemoteScreen(isOpen: boolean, isInUse = true) {
  const [count, setCount] = useState(0);
  const timer = useRef(0);
  const [error, setError] = useState('');
  const queue = useRef(Promise.resolve());
  const moved = useRef(0);
  const pause = isInUse ? PAUSE : LOOKING_PAUSE;

  // One after the other, so that letters arrive in the order they were typed.
  const send = useCallback((body: object): void => {
    queue.current = queue.current
      .then(() => post('screen', body))
      .then(
        () => setError(''),
        (problem: Error) => setError(problem.message),
      );
  }, []);

  useEffect(() => {
    if (isOpen) send({ kind: 'open' });
    return () => window.clearTimeout(timer.current);
  }, [isOpen, send]);

  /** The next picture is asked for when this one is there, however slow the line is. */
  const goOn = (): void => {
    window.clearTimeout(timer.current);
    // Nobody looks at a page in the background.
    const next = (): void => (document.hidden ? goOn() : setCount((n) => n + 1));
    timer.current = window.setTimeout(next, pause);
  };

  const press = (kind: 'down' | 'up', event: MouseEvent<HTMLElement>): void =>
    send({ kind, button: event.button === 2 ? 'right' : 'left', ...placeOf(event) });

  /** Only while a button is held, for dragging. */
  const move = (event: PointerEvent<HTMLElement>): void => {
    if (!event.buttons || event.timeStamp - moved.current < MOVE_PAUSE) return;
    moved.current = event.timeStamp;
    send({ kind: 'move', ...placeOf(event) });
  };

  const wheel = (event: WheelEvent<HTMLElement>): void =>
    send({ kind: 'wheel', steps: Math.sign(event.deltaY), ...placeOf(event) });

  const type = (event: KeyboardEvent): void => {
    const { key, shiftKey, ctrlKey, metaKey, altKey } = event;
    // Pasting arrives as text; Ctrl+V itself would paste the clipboard of the server.
    if (metaKey || (ctrlKey && key.toLowerCase() === 'v')) return;
    if (SPECIAL.has(key) || (ctrlKey && !altKey && key.length === 1)) {
      event.preventDefault();
      send({ kind: 'key', key, shift: shiftKey, ctrl: ctrlKey });
    } else if (key.length === 1) {
      event.preventDefault();
      send({ kind: 'text', text: key });
    }
  };

  const source = `/api/screen?n=${count}`;
  return { source, goOn, error, send, press, move, wheel, type };
}

export type RemoteScreenState = ReturnType<typeof useRemoteScreen>;
