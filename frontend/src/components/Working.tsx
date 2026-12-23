import { Check, Cog, type LucideIcon, TriangleAlert } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { type ReactElement, useEffect, useState } from 'react';

import { Logo } from '@/components/Logo';
import { formatNumber } from '@/lib/format';
import { t } from '@/lib/i18n';
import { cn } from '@/lib/utils';

export interface Step {
  text: string;
  state: 'done' | 'doing' | 'waiting' | 'failed';
  /** What it is about, at the far end of the line. */
  Icon?: LucideIcon;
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

const PACKETS = [0, 0.45, 0.9];

/** FXWright on the left, what it is busy with on the right, and data running between them. */
const Link = ({ step }: { step: Step }): ReactElement => {
  const hasFailed = step.state === 'failed';
  const Icon = hasFailed ? TriangleAlert : (step.Icon ?? Cog);
  return (
    <div aria-hidden className="flex items-center justify-center">
      <span className="grid size-16 place-items-center rounded-2xl border bg-background">
        <Logo className="size-9" />
      </span>
      <span
        className={cn(
          'relative h-0.5 w-24 overflow-visible sm:w-32',
          hasFailed ? 'bg-warn/50' : 'bg-primary/25',
        )}
      >
        {!hasFailed &&
          PACKETS.map((delay) => (
            <motion.span
              key={delay}
              className="absolute top-1/2 size-2 -translate-y-1/2 rounded-full bg-primary motion-reduce:hidden"
              animate={{ left: ['0%', '96%'], opacity: [0, 1, 1, 0] }}
              transition={{ duration: 1.4, delay, repeat: Infinity, ease: 'easeInOut' }}
            />
          ))}
      </span>
      <span
        className={cn(
          'relative grid size-16 place-items-center rounded-2xl border bg-background',
          hasFailed ? 'border-warn text-warn' : 'border-primary text-primary',
        )}
      >
        <AnimatePresence mode="wait" initial={false}>
          <motion.span
            key={step.text}
            initial={{ opacity: 0, scale: 0.6 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.6 }}
            transition={{ duration: 0.18 }}
          >
            <Icon className="size-8" strokeWidth={1.6} />
          </motion.span>
        </AnimatePresence>
      </span>
    </div>
  );
};

/** One piece per step. It fills when the step is done. */
const Track = ({ steps }: { steps: Step[] }): ReactElement => (
  <span aria-hidden className="flex w-full gap-1">
    {steps.map(({ text, state }) => (
      <span
        key={text}
        className="relative h-1.5 flex-1 overflow-hidden rounded-full bg-muted"
      >
        <motion.span
          className={cn(
            'absolute inset-y-0 left-0 rounded-full',
            state === 'failed' ? 'bg-warn' : 'bg-primary',
          )}
          initial={false}
          animate={{
            width: state === 'waiting' ? '0%' : state === 'done' ? '100%' : '55%',
          }}
          transition={{ duration: 0.6, ease: 'easeOut' }}
        />
      </span>
    ))}
  </span>
);

function useSeconds(): number {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setSeconds((n) => n + 1), 1000);
    return () => clearInterval(timer);
  }, []);
  return seconds;
}

/** The step under way in one changing line, what the last one found, and how far it all is. */
export function Working({ steps }: { steps: Step[] }): ReactElement {
  const seconds = useSeconds();
  const { index, share } = standOf(steps);
  const step = steps[index];
  const last = step.note ?? steps.slice(0, index).findLast(({ note }) => note)?.note;
  return (
    <div className="grid gap-6 py-4">
      <Link step={step} />
      <div role="status" className="grid min-h-14 content-start text-center">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={step.text}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18 }}
          >
            <p className="text-base font-medium text-balance">{step.text}</p>
            {last && (
              <p className="mt-1.5 flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
                {step.state !== 'failed' && (
                  <Check aria-hidden className="size-3.5 text-primary" strokeWidth={3} />
                )}
                {last}
              </p>
            )}
          </motion.div>
        </AnimatePresence>
      </div>
      <div className="grid gap-2">
        <Track steps={steps} />
        <p className="flex justify-between text-xs text-muted-foreground tabular-nums">
          <span>
            {t('Step {n} of {all}', { n: index + 1, all: steps.length })}
            <span className="sr-only">, {formatNumber(share, 0)}%</span>
          </span>
          <span aria-hidden>{t('{n} s', { n: seconds })}</span>
        </p>
      </div>
    </div>
  );
}
