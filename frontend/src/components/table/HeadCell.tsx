import { ArrowDown, ArrowUp } from 'lucide-react';
import type { ReactElement } from 'react';

import { TableHead } from '@/components/ui/table';
import { cn } from '@/lib/utils';

import { CELL, FROM } from './look';
import type { Column } from './types';

interface Props<T> {
  column: Column<T>;
  /** Undefined while the table is not sorted by this column. */
  isDown: boolean | undefined;
  onSort: () => void;
}

export function HeadCell<T>({ column, isDown, onSort }: Props<T>): ReactElement {
  const { title, help, numeric, sortBy, wide, from } = column;
  const direction = isDown ? 'descending' : 'ascending';
  const Arrow = isDown ? ArrowDown : ArrowUp;
  return (
    <TableHead
      title={help}
      aria-sort={isDown === undefined ? undefined : direction}
      className={cn(
        CELL,
        'text-[0.7rem] font-normal text-muted-foreground',
        numeric && 'text-right',
        wide && 'w-full',
        from && FROM[from],
      )}
    >
      {sortBy ? (
        <button
          type="button"
          onClick={onSort}
          className={cn(
            'inline-flex items-center gap-1 rounded outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring',
            isDown !== undefined && 'text-foreground',
          )}
        >
          {title}
          {isDown !== undefined && <Arrow aria-hidden className="size-3" />}
        </button>
      ) : (
        title
      )}
    </TableHead>
  );
}
