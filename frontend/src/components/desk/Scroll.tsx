import type { ReactElement, ReactNode } from 'react';

import { cn } from '@/lib/utils';

/** The usual inside of a panel without a chart or table. The keyboard can scroll it too. */
export const Scroll = ({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}): ReactElement => (
  <div
    // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
    tabIndex={0}
    className={cn(
      'h-full overflow-auto p-3 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset',
      className,
    )}
  >
    {children}
  </div>
);
