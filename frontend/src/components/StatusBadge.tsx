import { Check, Clock, TriangleAlert, X } from 'lucide-react';
import type { ReactElement } from 'react';

import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

export type Tone = 'good' | 'bad' | 'warn' | 'off';

const LOOK = {
  good: { Icon: Check, color: 'bg-up/12 text-up' },
  bad: { Icon: X, color: 'bg-down/12 text-down' },
  warn: { Icon: TriangleAlert, color: 'bg-warn/12 text-warn' },
  off: { Icon: Clock, color: 'bg-muted text-muted-foreground' },
};

export function StatusBadge({ tone, text }: { tone: Tone; text: string }): ReactElement {
  const { Icon, color } = LOOK[tone];
  return (
    <Badge variant="secondary" className={cn('border-transparent', color)}>
      <Icon aria-hidden strokeWidth={2.5} />
      {text}
    </Badge>
  );
}
