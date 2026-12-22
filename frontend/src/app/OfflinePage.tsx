import type { ReactElement } from 'react';

import { Note } from '@/components/Note';
import { Button } from '@/components/ui/button';
import { t } from '@/lib/i18n';

export const OfflinePage = ({ message }: { message: string }): ReactElement => (
  <main className="mx-auto mt-[20vh] grid max-w-sm gap-4 p-4">
    <Note tone="bad">{message}</Note>
    <Button onClick={() => location.reload()}>{t('Try again')}</Button>
  </main>
);
