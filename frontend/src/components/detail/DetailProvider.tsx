import { type ReactElement, type ReactNode, useState } from 'react';

import { Insight } from '@/components/ai/Insight';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

import { type Detail, DetailContext } from './context';

export function DetailProvider({ children }: { children: ReactNode }): ReactElement {
  const [detail, setDetail] = useState<Detail | null>(null);
  return (
    <DetailContext value={setDetail}>
      {children}
      {detail && (
        <Dialog open onOpenChange={(open) => !open && setDetail(null)}>
          <DialogContent
            className="max-h-[90dvh] overflow-y-auto sm:max-w-3xl"
            // Something without a subtitle has nothing to describe it with.
            {...(detail.about ? {} : { 'aria-describedby': undefined })}
          >
            <DialogHeader>
              <DialogTitle>{detail.title}</DialogTitle>
              {detail.about && <DialogDescription>{detail.about}</DialogDescription>}
            </DialogHeader>
            {detail.body}
            {detail.ai && <Insight about={detail.ai} />}
          </DialogContent>
        </Dialog>
      )}
    </DetailContext>
  );
}
