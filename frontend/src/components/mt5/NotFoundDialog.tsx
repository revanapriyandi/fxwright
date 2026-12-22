import type { ReactElement } from 'react';

import { Note } from '@/components/Note';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { t } from '@/lib/i18n';

/** Stays open while the search goes on, and gives way as soon as a terminal appears. */
export const NotFoundDialog = ({
  supported,
  onClose,
}: {
  supported: boolean;
  onClose: () => void;
}): ReactElement => (
  <Dialog open onOpenChange={(open) => !open && onClose()}>
    <DialogContent>
      <DialogHeader>
        <DialogTitle>{t('MetaTrader 5 was not found')}</DialogTitle>
        <DialogDescription>
          {t('FXWright looks for it on this computer every few seconds.')}
        </DialogDescription>
      </DialogHeader>
      <Note tone="info">
        {supported
          ? t(
              'Install MetaTrader 5 from the website of your broker and log in to a demo account. This window continues by itself.',
            )
          : t('MetaTrader 5 can only be reached from Windows.')}
      </Note>
    </DialogContent>
  </Dialog>
);
