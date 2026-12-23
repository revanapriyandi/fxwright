import {
  type KeyboardEvent,
  type PointerEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';

import { post } from '@/api/client';

const PAUSE = 250;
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

/** The picture of a screen elsewhere, and a way to press and type there. */
export function useRemoteScreen(isOpen: boolean) {
  const [count, setCount] = useState(0);
  const timer = useRef(0);
  const [error, setError] = useState('');
  const queue = useRef(Promise.resolve());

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
    timer.current = window.setTimeout(() => setCount((n) => n + 1), PAUSE);
  };

  const press = (kind: 'down' | 'up', event: PointerEvent<HTMLElement>): void => {
    const box = event.currentTarget.getBoundingClientRect();
    send({
      kind,
      button: event.button === 2 ? 'right' : 'left',
      x: (event.clientX - box.left) / box.width,
      y: (event.clientY - box.top) / box.height,
    });
  };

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

  return { source: `/api/screen?n=${count}`, goOn, error, send, press, type };
}
