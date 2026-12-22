import { Table2 } from 'lucide-react';
import { type MouseEvent, type ReactElement, type ReactNode, useState } from 'react';

import { RightClick } from '@/components/menu/RightClick';
import type { Menu } from '@/components/menu/types';
import type { Column } from '@/components/table/types';
import { Button } from '@/components/ui/button';
import { download, toCsv } from '@/lib/csv';
import { t } from '@/lib/i18n';
import { cn } from '@/lib/utils';

import { NumbersTable } from './NumbersTable';

export interface TextColumn<T> extends Column<T> {
  cell: (row: T) => string;
}

interface Props<T> {
  label: string;
  columns: TextColumn<T>[];
  /** Oldest first. */
  rows: T[];
  /** Entries above the usual ones of a right click. */
  menu?: (event: MouseEvent) => Menu;
  className?: string;
  /** Stays in place when the table is shown. */
  header?: ReactNode;
  children: ReactNode;
}

function save<T>(label: string, columns: TextColumn<T>[], rows: T[]): void {
  const head = columns.map(({ title }) => title);
  const lines = rows.map((row) => columns.map(({ cell }) => cell(row)));
  download(
    `fxwright-${label.toLowerCase().replaceAll(' ', '-')}.csv`,
    toCsv([head, ...lines]),
  );
}

/** Fills its place, and turns into a table on request, for eyes and for screen readers. */
export function ChartFrame<T>(props: Props<T>): ReactElement {
  const { label, columns, rows, menu, className, header, children } = props;
  const [isTable, setIsTable] = useState(false);
  const flip = (): void => setIsTable(!isTable);
  const entries = (event: MouseEvent): Menu => {
    const own = (!isTable && menu?.(event)) || [];
    return [
      ...own,
      ...(own.length ? (['line'] as const) : []),
      { text: t('Show as a table'), checked: isTable, run: flip },
      { text: t('Download as CSV'), run: () => save(label, columns, rows) },
    ];
  };
  return (
    <RightClick menu={entries}>
      <div
        role="group"
        aria-label={label}
        className={cn(
          'group/chart relative flex h-full min-h-0 flex-col overflow-hidden',
          className,
        )}
      >
        {header}
        {isTable ? (
          <NumbersTable label={label} columns={columns} rows={rows} />
        ) : (
          children
        )}
        <Button
          variant="secondary"
          size="icon-xs"
          aria-pressed={isTable}
          aria-label={t('Show as a table')}
          title={t('Show as a table')}
          onClick={flip}
          className="absolute top-1.5 right-1.5 z-20 opacity-0 transition-opacity group-hover/chart:opacity-100 focus-visible:opacity-100 aria-pressed:opacity-100 pointer-coarse:opacity-100"
        >
          <Table2 />
        </Button>
      </div>
    </RightClick>
  );
}
