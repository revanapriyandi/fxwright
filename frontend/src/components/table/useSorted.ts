import { useMemo, useState } from 'react';

import type { Column } from './types';

interface Order {
  title: string;
  isDown: boolean;
}

type Value = number | string | null;

function compare(a: Value, b: Value): number {
  if (a === null || b === null) return Number(b === null) - Number(a === null);
  return typeof a === 'string' ? a.localeCompare(String(b)) : a - Number(b);
}

interface Sorted<T> {
  sorted: T[];
  order: Order | null;
  /** First press: largest on top. Second: smallest. Third: the original order. */
  toggle: (title: string) => void;
}

export function useSorted<T>(rows: T[], columns: Column<T>[]): Sorted<T> {
  const [order, setOrder] = useState<Order | null>(null);
  const sorted = useMemo(() => {
    const by = columns.find(({ title }) => title === order?.title)?.sortBy;
    if (!by || !order) return rows;
    const way = order.isDown ? -1 : 1;
    return rows.toSorted((a, b) => way * compare(by(a), by(b)));
  }, [rows, columns, order]);
  const toggle = (title: string): void =>
    setOrder((old) => {
      if (old?.title !== title) return { title, isDown: true };
      return old.isDown ? { title, isDown: false } : null;
    });
  return { sorted, order, toggle };
}
