import { Check } from 'lucide-react';
import { motion } from 'motion/react';
import type { ReactElement } from 'react';

import { t } from '@/lib/i18n';
import { cn } from '@/lib/utils';

import type { Step } from './types';

interface Props {
  steps: Step[];
  current: number;
  /** Steps that were done can be opened again. */
  onGo: (index: number) => void;
}

/** The way through the setup, always in sight. */
export const Stepper = ({ steps, current, onGo }: Props): ReactElement => (
  <nav aria-label={t('Progress')}>
    <ol className="flex items-center gap-1 sm:gap-2">
      {steps.map(({ name, Icon }, i) => {
        const isPast = i < current;
        const isNow = i === current;
        return (
          <li key={name} className="flex items-center gap-1 sm:gap-2">
            {i > 0 && (
              <span className="relative hidden h-0.5 w-6 overflow-hidden rounded bg-border md:block xl:w-12">
                <motion.span
                  className="absolute inset-0 origin-left bg-primary"
                  initial={false}
                  animate={{ scaleX: i <= current ? 1 : 0 }}
                  transition={{ duration: 0.35 }}
                />
              </span>
            )}
            <button
              type="button"
              disabled={!isPast}
              aria-current={isNow ? 'step' : undefined}
              onClick={() => onGo(i)}
              className={cn(
                'flex h-9 items-center gap-2 rounded-full border border-transparent px-2.5 text-sm text-muted-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring',
                isPast && 'text-foreground hover:bg-muted',
                isNow && 'border-primary bg-primary/12 font-medium text-foreground',
              )}
            >
              {isPast ? (
                <Check aria-hidden className="size-4 text-up" strokeWidth={3} />
              ) : (
                <Icon aria-hidden className={cn('size-4', isNow && 'text-primary')} />
              )}
              <span className={cn(!isNow && 'sr-only lg:not-sr-only')}>{name}</span>
            </button>
          </li>
        );
      })}
    </ol>
  </nav>
);
