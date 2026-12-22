import { type ReactElement, useState } from 'react';

import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { t } from '@/lib/i18n';

import { Stages } from './Stages';
import type { Install } from './useInstall';

/** The installation in a window of its own. It closes only when nothing is running. */
export function InstallDialog({ install }: { install: Install }): ReactElement {
  const { busy, error, checks } = install;
  // Remembers which outcome was read, so that the next attempt opens the window again.
  const [read, setRead] = useState<unknown>(null);
  const outcome = error ?? checks;
  const hasFailed = !busy && outcome !== null;
  const isOpen = busy || (hasFailed && outcome !== read);
  return (
    <Dialog open={isOpen} onOpenChange={() => !busy && setRead(outcome)}>
      <DialogContent className="sm:max-w-md" showCloseButton={false}>
        <DialogHeader>
          <DialogTitle>
            {hasFailed ? t('The AI has not started') : t('Setting everything up')}
          </DialogTitle>
          <DialogDescription>
            {hasFailed
              ? t('Solve this first, then start again.')
              : t('Usually done within a minute.')}
          </DialogDescription>
        </DialogHeader>
        <Stages {...install} />
        {hasFailed && (
          <DialogFooter>
            <Button variant="outline" onClick={() => setRead(outcome)}>
              {t('Close')}
            </Button>
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  );
}
