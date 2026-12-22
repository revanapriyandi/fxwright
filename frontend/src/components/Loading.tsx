import type { ReactElement } from 'react';

import { Spinner } from '@/components/ui/spinner';
import { t } from '@/lib/i18n';

/** For work that takes a while and deserves an explanation. */
export const Loading = ({ text = t('Loading') }: { text?: string }): ReactElement => (
  <p role="status" className="flex items-center gap-3 py-2 text-sm text-muted-foreground">
    <Spinner aria-hidden />
    {text}
  </p>
);
