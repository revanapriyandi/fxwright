import { type ReactElement, type ReactNode, Suspense, useState } from 'react';

import { useCandles } from '@/api/desk';
import { Placeholder } from '@/components/Placeholder';
import { Note } from '@/components/Note';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { t } from '@/lib/i18n';
import { later } from '@/lib/later';

import { TicketContext, type TicketStart } from './context';

const TicketForm = later(() => import('./TicketForm'), 'TicketForm');

function Ticket({ start, onClose }: { start: TicketStart; onClose: () => void }) {
  const { data, error } = useCandles({
    symbol: start.symbol,
    timeframe: 'H1',
    count: 60,
  });
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t('New order: {name}', { name: start.symbol })}</DialogTitle>
          <DialogDescription>
            {t('Yours, not the AI’s. The AI will not touch it. A stop loss is required.')}
          </DialogDescription>
        </DialogHeader>
        {data && (
          <Suspense fallback={<Placeholder chart="h-72" />}>
            <TicketForm start={start} candles={data} onDone={onClose} />
          </Suspense>
        )}
        {!data && !error && <Placeholder chart="h-72" />}
        {error && <Note tone="bad">{error.message}</Note>}
      </DialogContent>
    </Dialog>
  ) satisfies ReactElement;
}

export function TicketProvider({ children }: { children: ReactNode }): ReactElement {
  const [start, setStart] = useState<TicketStart | null>(null);
  return (
    <TicketContext value={setStart}>
      {children}
      {start && <Ticket start={start} onClose={() => setStart(null)} />}
    </TicketContext>
  );
}
