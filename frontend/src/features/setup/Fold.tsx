import { ChevronDown, type LucideIcon } from 'lucide-react';
import type { ReactElement, ReactNode } from 'react';

interface Props {
  Icon: LucideIcon;
  title: string;
  note?: string;
  children: ReactNode;
}

/** A `Block` that stays closed until somebody needs it. */
export const Fold = ({ Icon, title, note, children }: Props): ReactElement => (
  <details className="group rounded-xl border bg-card">
    <summary className="flex min-h-14 cursor-pointer list-none items-center gap-2.5 rounded-xl px-5 text-sm font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring">
      <Icon aria-hidden className="size-4.5 shrink-0 text-primary" />
      {title}
      {note && <span className="font-normal text-muted-foreground">({note})</span>}
      <ChevronDown
        aria-hidden
        className="ml-auto size-4 text-muted-foreground transition-transform group-open:rotate-180"
      />
    </summary>
    <div className="grid gap-5 px-5 pb-5">{children}</div>
  </details>
);
