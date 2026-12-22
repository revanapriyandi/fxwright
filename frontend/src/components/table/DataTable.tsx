import { Bot } from 'lucide-react';
import type { KeyboardEvent, MouseEvent, ReactElement } from 'react';

import { useAskAgent } from '@/components/agent/ask';
import { RightClick } from '@/components/menu/RightClick';
import type { Menu } from '@/components/menu/types';
import { Table, TableBody, TableHeader, TableRow } from '@/components/ui/table';
import { t } from '@/lib/i18n';
import { cn } from '@/lib/utils';

import { BodyRow } from './BodyRow';
import { HeadCell } from './HeadCell';
import type { Column, Mark } from './types';
import { useSorted } from './useSorted';

interface Props<T> {
  caption: string;
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => string | number;
  /** What a right click on a row offers. */
  rowMenu?: (row: T) => Menu;
  /** Shows everything about a row, for a click on it. */
  onOpen?: (row: T) => void;
  /** Points at rows that deserve attention. */
  mark?: (row: T) => Mark | null;
  className?: string;
}

const MOST_TOLD = 1500; // characters of a row that are handed to the agent

const rowAt = (target: EventTarget): HTMLElement | null =>
  (target as HTMLElement).closest<HTMLElement>('tr[data-row]');

/** The arrow keys walk through the rows. */
function walk(event: KeyboardEvent): void {
  const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
  if (!step) return;
  const all = [...event.currentTarget.querySelectorAll<HTMLElement>('tr[data-row]')];
  const now = rowAt(event.target);
  const next = all[now ? all.indexOf(now) + step : 0];
  if (!next) return;
  event.preventDefault();
  next.focus();
}

/** A compact table: sortable, walkable with the arrow keys, with a menu on every row. */
export function DataTable<T>(props: Props<T>): ReactElement {
  const { caption, columns, rows, rowKey, rowMenu, onOpen, mark, className } = props;
  const { sorted, order, toggle } = useSorted(rows, columns);
  const ask = useAskAgent();

  const menuAt = (event: MouseEvent): Menu => {
    const row = sorted[Number(rowAt(event.target)?.dataset.row ?? -1)];
    if (!row) return [];
    const what = JSON.stringify(row).slice(0, MOST_TOLD);
    const own = rowMenu?.(row) ?? [];
    const text = t('Ask the AI agent about it');
    if (own.some((one) => one !== 'line' && one.text === text)) return own;
    const run = (): void =>
      ask(t('Explain this entry of “{name}”: {what}', { name: caption, what }));
    return [...own, ...(own.length ? (['line'] as const) : []), { text, Icon: Bot, run }];
  };
  const table = (
    // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions
    <div
      role="group"
      aria-label={caption}
      // Focusable, so the keyboard can scroll a table that is wider than the screen.
      // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
      tabIndex={0}
      onKeyDown={walk}
      className={cn(
        '@container/table h-full overflow-auto outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset',
        '[&>[data-slot=table-container]]:overflow-visible',
        className,
      )}
    >
      <Table className="text-xs">
        <TableHeader className="sticky top-0 z-10 bg-card shadow-[inset_0_-1px_var(--border)]">
          <TableRow className="border-0 hover:bg-transparent">
            {columns.map((column) => (
              <HeadCell
                key={column.title}
                column={column}
                isDown={order?.title === column.title ? order.isDown : undefined}
                onSort={() => toggle(column.title)}
              />
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {sorted.map((row, i) => (
            <BodyRow
              key={rowKey(row)}
              index={i}
              row={row}
              columns={columns}
              mark={mark?.(row) ?? null}
              onOpen={onOpen && (() => onOpen(row))}
            />
          ))}
        </TableBody>
      </Table>
    </div>
  );
  return <RightClick menu={menuAt}>{table}</RightClick>;
}
