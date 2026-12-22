import { CircleHelp } from 'lucide-react';
import type { ReactElement } from 'react';

import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { t } from '@/lib/i18n';
import { cn } from '@/lib/utils';

interface Props {
  /** What it explains, for screen readers. */
  about: string;
  text: string;
  className?: string;
}

/** An explanation that waits behind a question mark instead of filling the page. */
export const HelpTip = ({ about, text, className }: Props): ReactElement => (
  <Popover>
    <PopoverTrigger
      type="button"
      aria-label={t('Help: {name}', { name: about })}
      className={cn(
        'grid size-6 shrink-0 place-items-center rounded-full text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring',
        className,
      )}
    >
      <CircleHelp aria-hidden className="size-4" />
    </PopoverTrigger>
    <PopoverContent side="top" className="w-72 text-sm leading-relaxed">
      {text}
    </PopoverContent>
  </Popover>
);
