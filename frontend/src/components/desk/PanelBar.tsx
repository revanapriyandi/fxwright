import type { ReactElement, ReactNode } from 'react';

import { cn } from '@/lib/utils';

interface Props {
  as?: 'div' | 'form';
  className?: string;
  children: ReactNode;
  onSubmit?: (event: React.FormEvent) => void;
}

/**
 * The controls above the content of a panel. Always one line: in a narrow panel it is swiped
 * sideways, so that the content below keeps its room.
 */
export const PanelBar = ({
  as: Tag = 'div',
  className,
  children,
  onSubmit,
}: Props): ReactElement => (
  <Tag
    onSubmit={onSubmit}
    className={cn(
      'flex h-9 shrink-0 items-center gap-2 overflow-x-auto overflow-y-hidden border-b px-2 text-xs whitespace-nowrap [scrollbar-width:none] *:shrink-0',
      className,
    )}
  >
    {children}
  </Tag>
);

/** A panel with controls on top and content that takes the rest. */
export const PanelBody = ({
  bar,
  children,
}: {
  bar: ReactNode;
  children: ReactNode;
}): ReactElement => (
  <div className="flex h-full min-h-0 flex-col">
    {bar}
    <div className="min-h-0 flex-1 overflow-auto">{children}</div>
  </div>
);
