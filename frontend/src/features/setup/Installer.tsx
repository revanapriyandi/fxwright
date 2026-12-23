import { AnimatePresence, motion } from 'motion/react';
import { type FormEvent, type ReactElement, useEffect, useRef, useState } from 'react';

import type { Settings } from '@/api/types';
import { Backdrop } from '@/components/Backdrop';
import type { Found } from '@/components/install/values';
import { Note } from '@/components/Note';
import { Button } from '@/components/ui/button';
import { t } from '@/lib/i18n';

import { keep, recall } from './kept';
import { STEPS } from './steps';
import { TopBar } from './TopBar';
import type { Setup } from './types';
import { useSetup } from './useSetup';

interface Props {
  settings: Settings;
  /** An account that was found automatically. */
  found: Found | null;
  onDone: () => void;
}

const SLIDE = 24;

/** Each new step begins at its title, for the eye and for the keyboard. */
function useStepFocus(index: number) {
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    title.current?.focus();
    window.scrollTo(0, 0);
  }, [index]);
  return title;
}

/** Moving between the steps, and what stands in the way. */
function useSteps(setup: Setup) {
  const [index, setIndex] = useState(() => {
    // Back to where the owner left, but not past a step that no longer holds.
    const last = setup.settings.configured ? 0 : (recall()?.index ?? 0);
    const open = STEPS.findIndex(({ problem }) => Boolean(problem?.(setup)));
    return Math.min(last, open < 0 ? STEPS.length - 1 : open);
  });
  const [complaint, setComplaint] = useState<string | null>(null);
  const go = (to: number): void => {
    setComplaint(null);
    setIndex(to);
    if (!setup.settings.configured) keep({ index: to });
  };
  const submit = (event: FormEvent): void => {
    event.preventDefault();
    const { problem, onNext } = STEPS[index];
    const found = problem?.(setup) ?? null;
    if (found) setComplaint(found);
    else if (index < STEPS.length - 1) {
      onNext?.(setup);
      go(index + 1);
    }
  };
  return { index, complaint, go, submit, isLast: index === STEPS.length - 1 };
}

/** From nothing to a trading AI: one question after the other, in one column. */
export function Installer({ settings, found, onDone }: Props): ReactElement {
  // Saving refreshes the settings, so remember whether this was the first setup.
  const [first] = useState(!settings.configured);
  const setup = useSetup(settings, found, onDone);
  const { index, complaint, go, submit, isLast } = useSteps(setup);
  const title = useStepFocus(index);
  const step = STEPS[index];
  return (
    <div className="relative isolate flex min-h-dvh flex-col overflow-x-clip">
      <Backdrop className="fixed -z-10" />
      <TopBar index={index} onGo={go} onLeave={first ? undefined : onDone} />
      <form
        noValidate
        onSubmit={submit}
        className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 pt-8 md:px-8 lg:pt-10"
      >
        <h1
          ref={title}
          tabIndex={-1}
          className="text-2xl font-semibold tracking-tight text-balance outline-none"
        >
          {step.title}
        </h1>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={index}
            className="grid gap-4"
            initial={{ opacity: 0, x: SLIDE }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -SLIDE }}
            transition={{ duration: 0.2 }}
          >
            <step.View setup={setup} />
          </motion.div>
        </AnimatePresence>
        {complaint && <Note tone="bad">{complaint}</Note>}
        {/* Always at the same place, so the hand learns the way. */}
        <footer className="sticky bottom-0 z-10 mt-auto flex items-center justify-between gap-2 py-4 before:absolute before:inset-y-0 before:left-1/2 before:-z-10 before:w-screen before:-translate-x-1/2 before:border-t before:border-border before:bg-background">
          <Button
            variant="outline"
            size="lg"
            className={index ? undefined : 'invisible'}
            onClick={() => go(index - 1)}
          >
            {t('Back')}
          </Button>
          {!isLast && (
            <Button type="submit" size="lg" className="px-6">
              {step.next ?? t('Continue')}
            </Button>
          )}
        </footer>
      </form>
    </div>
  );
}
