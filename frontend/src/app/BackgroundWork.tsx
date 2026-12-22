import { ChevronUp } from 'lucide-react';
import { type ReactElement, useState } from 'react';
import { useNavigate } from 'react-router';

import type { JobState } from '@/api/types';
import { isGettingReady, startSteps, startupHidden } from '@/components/bot/startup';
import { useLive } from '@/components/status';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Progress } from '@/components/ui/progress';
import { Spinner } from '@/components/ui/spinner';
import { standOf } from '@/components/Working';
import { t } from '@/lib/i18n';

interface Work {
  id: string;
  name: string;
  /** What it does at this moment. */
  text?: string;
  /** In percent, when that is known. */
  share?: number;
  open: () => void;
}

const JOBS: Record<string, string> = {
  probe: t('Reading the account'),
  doctor: t('Checking the setup'),
  trial: t('Sending the test order'),
  add: t('Installing a component'),
  ai: t('Signing in to the AI'),
  learn: t('Training the model again'),
  backtest: t('Replaying history'),
  practice: t('Preparing the practice account'),
};

const isRunning = ([, job]: [string, JobState]): boolean => job.running;

function useWork(): Work[] {
  const { status, jobs } = useLive();
  const isHidden = startupHidden.use();
  const go = useNavigate();
  const work: Work[] = Object.entries(jobs)
    .filter(isRunning)
    .map(([id]) => ({ id, name: JOBS[id] ?? id, open: () => void go('/tools') }));
  if (isGettingReady(status)) {
    const steps = startSteps(status);
    const { index, share } = standOf(steps);
    const open = (): void => startupHidden.set(false);
    const start = { id: 'start', name: t('The AI is getting ready'), open };
    // While its window is open, a second sign would only repeat it.
    if (isHidden) work.unshift({ ...start, text: steps[index].text, share });
  } else if (status.learning) {
    const open = (): void => void go('/strategies');
    work.unshift({ id: 'learning', name: t('Training the model again'), open });
  }
  return work;
}

const Item = ({ work, onOpen }: { work: Work; onOpen: () => void }): ReactElement => (
  <button
    type="button"
    onClick={onOpen}
    className="grid w-full gap-1.5 rounded-md px-2 py-2 text-left outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
  >
    <span className="flex items-center gap-2 text-xs font-medium">
      <Spinner aria-hidden className="size-3.5 text-primary" />
      {work.name}
    </span>
    {work.text && <small className="text-xs text-muted-foreground">{work.text}</small>}
    {work.share !== undefined && <Progress aria-label={work.name} value={work.share} />}
  </button>
);

/** In the corner of every page: what is being worked on while you do something else. */
export function BackgroundWork(): ReactElement | null {
  const work = useWork();
  const [open, setOpen] = useState(false);
  if (!work.length) return null;
  const [first] = work;
  const title =
    work.length > 1 ? t('{n} in the background', { n: work.length }) : first.name;
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger className="fixed bottom-20 left-3 z-40 flex max-w-[80vw] items-center gap-2 rounded-lg border bg-popover px-3 py-2 text-xs font-medium shadow-md outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring md:bottom-3 md:left-17">
        <Spinner aria-hidden className="size-3.5 text-primary" />
        <span role="status" className="truncate">
          {title}
        </span>
        <ChevronUp aria-hidden className="size-3.5 text-muted-foreground" />
      </PopoverTrigger>
      <PopoverContent
        side="top"
        align="start"
        aria-label={t('In the background')}
        className="gap-0 p-1"
      >
        {work.map((one) => (
          <Item
            key={one.id}
            work={one}
            onOpen={() => {
              setOpen(false);
              one.open();
            }}
          />
        ))}
      </PopoverContent>
    </Popover>
  );
}
