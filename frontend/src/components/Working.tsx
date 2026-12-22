import { AnimatePresence, motion } from 'motion/react';
import type { ReactElement } from 'react';

import { Progress } from '@/components/ui/progress';
import { t } from '@/lib/i18n';

export interface Step {
  text: string;
  state: 'done' | 'doing' | 'waiting' | 'failed';
  /** What came out of it, or what went wrong. */
  note?: string;
}

/** The step to talk about, and how far the whole work is in percent. */
export function standOf(steps: Step[]): { index: number; share: number } {
  const at = steps.findIndex(({ state }) => state === 'doing' || state === 'failed');
  const done = steps.filter(({ state }) => state === 'done').length;
  // A step under way counts for half, so the bar moves from the first moment.
  const share = ((done + (at < 0 ? 0 : 0.5)) / steps.length) * 100;
  return { index: at < 0 ? steps.length - 1 : at, share };
}

const RADIUS = 20;
const LENGTH = 2 * Math.PI * RADIUS;

const Ring = (): ReactElement => (
  <svg viewBox="0 0 48 48" aria-hidden="true" className="size-14 animate-spin">
    <circle
      cx="24"
      cy="24"
      r={RADIUS}
      fill="none"
      strokeWidth="4"
      className="stroke-muted"
    />
    <circle
      cx="24"
      cy="24"
      r={RADIUS}
      fill="none"
      strokeWidth="4"
      strokeLinecap="round"
      strokeDasharray={`${LENGTH * 0.28} ${LENGTH}`}
      className="stroke-primary"
    />
  </svg>
);

/** The step under way in one changing line, and how far the whole work is. */
export function Working({ steps }: { steps: Step[] }): ReactElement {
  const { index, share } = standOf(steps);
  const { text, note } = steps[index];
  const found = note ?? steps[index - 1]?.note;
  return (
    <div className="grid justify-items-center gap-5 py-3">
      <Ring />
      <div role="status" className="grid min-h-14 w-full content-start text-center">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={text}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18 }}
          >
            <p className="font-medium text-balance">{text}</p>
            {found && <p className="mt-1 text-xs text-muted-foreground">{found}</p>}
          </motion.div>
        </AnimatePresence>
      </div>
      <div className="flex w-full items-center gap-3">
        <Progress aria-label={t('Progress')} value={share} className="h-1.5" />
        <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
          {index + 1}/{steps.length}
        </span>
      </div>
    </div>
  );
}
