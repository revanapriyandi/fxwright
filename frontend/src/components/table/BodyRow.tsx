import type { ReactElement } from 'react';

import { TableCell, TableRow } from '@/components/ui/table';
import { t } from '@/lib/i18n';
import { cn } from '@/lib/utils';

import { CELL, FROM } from './look';
import { MarkSign } from './MarkSign';
import type { Column, Mark } from './types';

const TINT = {
  good: 'bg-up/8 hover:bg-up/14',
  bad: 'bg-down/8 hover:bg-down/14',
  warn: 'bg-warn/8 hover:bg-warn/14',
  info: 'bg-primary/8 hover:bg-primary/14',
};

interface Props<T> {
  index: number;
  row: T;
  columns: Column<T>[];
  mark: Mark | null;
  onOpen?: () => void;
}

export function BodyRow<T>({
  index,
  row,
  columns,
  mark,
  onOpen,
}: Props<T>): ReactElement {
  return (
    <TableRow
      data-row={index}
      tabIndex={-1}
      onClick={onOpen}
      onKeyDown={(event) => {
        if (event.key === 'Enter' && event.target === event.currentTarget) onOpen?.();
      }}
      className={cn(
        'border-border/60 outline-none focus:bg-accent',
        onOpen && 'cursor-pointer',
        mark && TINT[mark.tone],
      )}
    >
      {columns.map(({ title, numeric, wide, from, cell }, i) => (
        <TableCell
          key={title}
          className={cn(
            CELL,
            numeric && 'text-right',
            wide && 'max-w-0 min-w-40 truncate',
            from && FROM[from],
          )}
        >
          {i === 0 && mark && <MarkSign mark={mark} />}
          {i === 0 && onOpen ? (
            <button
              type="button"
              className="rounded outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {cell(row)}
              <span className="sr-only">, {t('show details')}</span>
            </button>
          ) : (
            cell(row)
          )}
        </TableCell>
      ))}
    </TableRow>
  );
}
