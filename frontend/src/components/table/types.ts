import type { ReactNode } from 'react';

/** The bot or the AI points at a row, and says why. */
export interface Mark {
  tone: 'good' | 'bad' | 'warn' | 'info';
  text: string;
}

export interface Column<T> {
  title: string;
  /** Explains the column on hover. */
  help?: string;
  /** Numbers are aligned to the right. */
  numeric?: boolean;
  cell: (row: T) => ReactNode;
  /** Makes the column sortable by this value. */
  sortBy?: (row: T) => number | string | null;
  /** Take the space that is left. Other columns are as wide as their content. */
  wide?: boolean;
  /** Shown only when the panel has at least this width. */
  from?: 'md' | 'lg' | 'xl';
}
