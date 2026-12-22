import type { ReactElement } from 'react';

import { cn } from '@/lib/utils';

/** An F of two boards in a dovetail joint: a wright is a maker who fits parts together. */
export const Logo = ({ className }: { className?: string }): ReactElement => (
  <svg
    viewBox="0 0 48 48"
    aria-hidden="true"
    className={cn('size-8 shrink-0', className)}
  >
    <path
      fill="currentColor"
      className="text-foreground"
      d="M7 5L20.5 5L20.5 8.15L12.5 6.25L12.5 17.25L20.5 15.35L20.5 43L7 43z"
    />
    <path
      fill="currentColor"
      className="text-primary"
      d="M42 5L22.5 5L22.5 9.4625L14.5 8.0875L14.5 15.4125L22.5 14.0375L22.5 18.5L42 18.5zM22.5 23.5L34.5 23.5L34.5 33.5L22.5 33.5z"
    />
  </svg>
);
