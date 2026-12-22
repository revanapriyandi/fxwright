import { Bot, Hand, HelpCircle } from 'lucide-react';
import type { ReactElement } from 'react';

import type { Owner } from '@/api/types';
import { t } from '@/lib/i18n';
import { cn } from '@/lib/utils';

const LOOK = {
  bot: [Bot, t('AI'), 'text-primary'],
  you: [Hand, t('You'), 'text-foreground'],
  other: [HelpCircle, t('Other robot'), 'text-warn'],
} as const;

export const ownerName = (owner: Owner): string => LOOK[owner][1];

/** Who opened it. */
export function OwnerBadge({ owner }: { owner: Owner }): ReactElement {
  const [Icon, name, color] = LOOK[owner];
  return (
    <span className="inline-flex items-center gap-1">
      <Icon aria-hidden className={cn('size-3.5', color)} />
      {name}
    </span>
  );
}
