import { type ReactElement, type ReactNode, Suspense, useState } from 'react';

import { Placeholder } from '@/components/Placeholder';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { t } from '@/lib/i18n';
import { cn } from '@/lib/utils';

interface Props {
  name: string;
  value: ReactNode;
  className?: string;
  /** What a click shows. It gets a way to close itself. */
  children: (close: () => void) => ReactNode;
}

/** A figure of the account that opens to show where it comes from. */
export function AccountFigure(props: Props): ReactElement {
  const { name, value, className, children } = props;
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        className={cn(
          'grid rounded-md px-2 py-1 text-left leading-tight outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring data-[state=open]:bg-muted',
          className,
        )}
      >
        <span className="text-[0.65rem] text-muted-foreground">{name}</span>
        <span className="text-sm font-semibold whitespace-nowrap">{value}</span>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        aria-label={t('{name} in detail', { name })}
        className="max-h-[80dvh] w-[min(24rem,94vw)] gap-3 overflow-y-auto p-3"
      >
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-sm font-semibold">{name}</h2>
          <span className="text-base font-semibold">{value}</span>
        </div>
        <Suspense fallback={<Placeholder />}>{children(() => setOpen(false))}</Suspense>
      </PopoverContent>
    </Popover>
  );
}
