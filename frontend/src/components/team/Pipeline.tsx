import { Check, X } from 'lucide-react';
import { motion } from 'motion/react';
import type { ReactElement } from 'react';

import type { LiveStep, StepState } from '@/api/types/team';
import { t } from '@/lib/i18n';
import { cn } from '@/lib/utils';

import { agentName, ROLES } from './look';

const TILE: Record<StepState, string> = {
  waiting: 'text-muted-foreground',
  working: 'border-primary bg-primary/10 text-primary',
  done: 'border-primary/50 text-foreground',
  failed: 'border-warn/60 text-warn',
  skipped: 'text-muted-foreground opacity-50',
};

const STATES: Record<StepState, string> = {
  waiting: t('waits its turn'),
  working: t('is working'),
  done: t('done'),
  failed: t('stopped here'),
  skipped: t('not needed'),
};

/** Work moves along the line from one to the next. */
const Line = ({ isPast, isNow }: { isPast: boolean; isNow: boolean }): ReactElement => (
  <span
    aria-hidden
    className={cn(
      'relative mt-5 h-0.5 min-w-1 flex-1 rounded',
      isPast ? 'bg-primary' : 'bg-border',
    )}
  >
    {isNow && (
      <motion.span
        className="absolute top-1/2 size-2 -translate-y-1/2 rounded-full bg-primary motion-reduce:hidden"
        animate={{ left: ['0%', '100%'], opacity: [0, 1, 1, 0] }}
        transition={{ duration: 1.1, repeat: Infinity, ease: 'easeInOut' }}
      />
    )}
  </span>
);

const Mark = ({ state }: { state: StepState }): ReactElement | null => {
  if (state !== 'done' && state !== 'failed') return null;
  const Icon = state === 'done' ? Check : X;
  return (
    <span
      className={cn(
        'absolute -right-1.5 -bottom-1.5 grid size-4 place-items-center rounded-full text-background',
        state === 'done' ? 'bg-primary' : 'bg-warn',
      )}
    >
      <Icon aria-hidden className="size-3" strokeWidth={3.5} />
    </span>
  );
};

/** The team in the order it works, with the one who is busy right now. */
export const Pipeline = ({ steps }: { steps: LiveStep[] }): ReactElement => (
  <ol className="flex items-start gap-1">
    {steps.map((step, i) => {
      const { Icon } = ROLES[step.role];
      const { state } = step;
      const isReached = state !== 'waiting' && state !== 'skipped';
      return (
        <li
          key={step.id}
          className={cn('flex min-w-0 items-start gap-1', i > 0 && 'flex-1')}
        >
          {i > 0 && <Line isPast={isReached} isNow={state === 'working'} />}
          <span className="grid w-14 min-w-10 shrink justify-items-center gap-1.5 text-center">
            <span
              className={cn(
                'relative grid size-10 place-items-center rounded-xl border bg-background transition-colors',
                TILE[state],
              )}
            >
              {state === 'working' && (
                <motion.span
                  aria-hidden
                  className="absolute inset-0 rounded-xl border-2 border-primary motion-reduce:hidden"
                  animate={{ scale: [1, 1.3], opacity: [0.7, 0] }}
                  transition={{ duration: 1.3, repeat: Infinity, ease: 'easeOut' }}
                />
              )}
              <Icon aria-hidden className="size-5" />
              <Mark state={state} />
            </span>
            <b className="w-full truncate text-xs font-medium">{agentName(step.name)}</b>
            <span className="sr-only">{STATES[state]}</span>
          </span>
        </li>
      );
    })}
  </ol>
);
