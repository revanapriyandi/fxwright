// Heavy parts of a page are drawn one after the other, so the page answers in between.
const PATIENCE_MS = 200; // a busy page still gets its next part

const waiting: (() => void)[] = [];
let isScheduled = false;

const whenIdle = (work: () => void): void => {
  if ('requestIdleCallback' in window)
    requestIdleCallback(work, { timeout: PATIENCE_MS });
  else setTimeout(work, 16);
};

function next(): void {
  waiting.shift()?.();
  isScheduled = waiting.length > 0;
  if (isScheduled) whenIdle(next);
}

/** Calls back when it is this one's turn. Returns a way to give the turn up. */
export function takeTurn(start: () => void): () => void {
  waiting.push(start);
  if (!isScheduled) {
    isScheduled = true;
    whenIdle(next);
  }
  return () => {
    const place = waiting.indexOf(start);
    if (place >= 0) waiting.splice(place, 1);
  };
}
