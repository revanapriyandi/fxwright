import { CircleCheck, Info, TriangleAlert } from 'lucide-react';
import type { ReactElement, ReactNode } from 'react';

import { Alert, AlertDescription } from '@/components/ui/alert';
import { cn } from '@/lib/utils';

type NoteTone = 'good' | 'bad' | 'warn' | 'info';

const LOOK = {
  good: { Icon: CircleCheck, color: 'border-up/30 bg-up/8 [&>svg]:text-up' },
  bad: { Icon: TriangleAlert, color: 'border-down/30 bg-down/8 [&>svg]:text-down' },
  warn: { Icon: TriangleAlert, color: 'border-warn/30 bg-warn/8 [&>svg]:text-warn' },
  info: { Icon: Info, color: 'border-primary/30 bg-primary/8 [&>svg]:text-primary' },
};

interface Props {
  tone: NoteTone;
  children: ReactNode;
}

/** A message in the flow of the page. Problems are announced at once. */
export function Note({ tone, children }: Props): ReactElement {
  const { Icon, color } = LOOK[tone];
  return (
    <Alert role={tone === 'bad' ? 'alert' : 'note'} className={cn(color)}>
      <Icon aria-hidden />
      <AlertDescription className="grid gap-2 text-foreground">
        {children}
      </AlertDescription>
    </Alert>
  );
}
