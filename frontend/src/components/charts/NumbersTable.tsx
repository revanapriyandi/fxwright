import type { ReactElement } from 'react';

import { DataTable } from '../table/DataTable';
import type { Column } from '../table/types';

const MOST_ROWS = 150;

interface Props<T> {
  label: string;
  columns: Column<T>[];
  /** Oldest first. The table shows the newest on top. */
  rows: T[];
}

/** The data of a chart, thinned out to what somebody can read. */
export function NumbersTable<T>({ label, columns, rows }: Props<T>): ReactElement {
  const step = Math.max(1, Math.ceil(rows.length / MOST_ROWS));
  const shown = rows
    .map((row, i) => ({ row, i }))
    .filter(({ i }) => (rows.length - 1 - i) % step === 0)
    .reverse();
  return (
    <DataTable
      caption={label}
      columns={columns.map(({ title, numeric, cell }) => ({
        title,
        numeric,
        cell: ({ row }: { row: T }) => cell(row),
      }))}
      rows={shown}
      rowKey={({ i }) => i}
    />
  );
}
