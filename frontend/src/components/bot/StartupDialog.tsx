import { type ReactElement, useEffect, useRef } from 'react';
import { toast } from 'sonner';

import { useStatus } from '@/components/status';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Working } from '@/components/Working';
import { t } from '@/lib/i18n';

import { isGettingReady, startSteps, startupHidden } from './startup';

const hide = (): void => startupHidden.set(true);

function Steps(): ReactElement {
  return (
    <Dialog open onOpenChange={hide}>
      <DialogContent className="sm:max-w-md" showCloseButton={false}>
        <DialogHeader>
          <DialogTitle>{t('The AI is getting ready')}</DialogTitle>
          <DialogDescription>{t('Usually done within a minute.')}</DialogDescription>
        </DialogHeader>
        <Working steps={startSteps(useStatus())} />
        <DialogFooter>
          <Button variant="outline" onClick={hide}>
            {t('Continue in the background')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Shows what the AI does after a start, instead of a page full of empty panels. */
export function StartupDialog(): ReactElement | null {
  const status = useStatus();
  const isBusy = isGettingReady(status);
  const isRunning = status.bot.running;
  const isHidden = startupHidden.use();
  const wasBusy = useRef(false);
  useEffect(() => {
    if (wasBusy.current && !isBusy) {
      startupHidden.set(false);
      if (isRunning) toast.success(t('The AI is ready'));
    }
    wasBusy.current = isBusy;
  }, [isBusy, isRunning]);
  return isBusy && !isHidden ? <Steps /> : null;
}
