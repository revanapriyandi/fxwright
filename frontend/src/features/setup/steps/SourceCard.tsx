import { Check, type LucideIcon } from 'lucide-react';
import type { ReactElement } from 'react';

import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

interface Props {
  Icon: LucideIcon;
  title: string;
  text: string;
  badge?: string;
  /** What a press does. */
  action: string;
  isChosen: boolean;
  isDone: boolean;
  isBusy?: boolean;
  onPick: () => void;
}

/** One place the bot can trade at. The whole card is the button. */
export function SourceCard(props: Props): ReactElement {
  const { Icon, title, text, badge, action, isChosen, isDone, isBusy, onPick } = props;
  return (
    <button
      type="button"
      aria-pressed={isChosen}
      disabled={isBusy}
      onClick={onPick}
      className={cn(
        'group flex w-full items-center gap-4 rounded-lg border bg-card p-4 text-left outline-none transition-colors hover:border-primary/60 focus-visible:ring-2 focus-visible:ring-ring',
        isChosen && 'border-primary bg-primary/8 ring-1 ring-primary',
      )}
    >
      <span
        className={cn(
          'grid size-10 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground',
          isChosen && 'bg-primary/15 text-primary',
        )}
      >
        <Icon aria-hidden className={cn('size-5', isBusy && 'animate-spin')} />
      </span>
      <span className="grid min-w-0 flex-1 gap-0.5">
        <span className="flex flex-wrap items-center gap-2 font-medium">
          {title} {badge && <Badge variant="secondary">{badge}</Badge>}
        </span>
        <span className="text-sm text-muted-foreground">{text}</span>
      </span>
      <span
        className={cn(
          'flex shrink-0 items-center gap-1.5 text-sm font-medium text-primary',
          isDone && 'text-up',
        )}
      >
        {isDone && <Check aria-hidden className="size-4" strokeWidth={3} />}
        <span className={cn(isDone && 'max-sm:sr-only')}>{action}</span>
      </span>
    </button>
  );
}
