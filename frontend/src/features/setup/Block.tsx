import type { LucideIcon } from 'lucide-react';
import type { ReactElement, ReactNode } from 'react';

import { cn } from '@/lib/utils';

interface Props {
  Icon: LucideIcon;
  title: string;
  /** At the right end of the heading. */
  aside?: ReactNode;
  className?: string;
  children: ReactNode;
}

/** The one kind of box in the setup: an icon, a heading and its content. */
export const Block = ({ Icon, title, aside, className, children }: Props) =>
  (
    <section
      aria-label={title}
      className={cn(
        'grid min-w-0 content-start gap-4 rounded-xl border bg-card p-5',
        className,
      )}
    >
      <header className="flex min-h-6 items-center gap-2.5">
        <Icon aria-hidden className="size-4.5 shrink-0 text-primary" />
        <h2 className="text-sm font-semibold">{title}</h2>
        {aside && <span className="ml-auto">{aside}</span>}
      </header>
      {children}
    </section>
  ) satisfies ReactElement;
