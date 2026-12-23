import { useMutation } from '@tanstack/react-query';
import { Download } from 'lucide-react';
import type { ReactElement } from 'react';

import { get } from '@/api/client';
import type { ExportedList } from '@/api/types';
import { ActionButton } from '@/components/ActionButton';
import { Scroll } from '@/components/desk/Scroll';
import { Note } from '@/components/Note';
import { download, toCsv } from '@/lib/csv';
import { formatNumber } from '@/lib/format';
import { t, tx } from '@/lib/i18n';

const LISTS: [what: string, name: string, text: string][] = [
  [
    'trades',
    t('Trades'),
    t('Entry, exit, size and result of everything that was closed.'),
  ],
  ['decisions', t('Decisions'), t('What was decided at each look, and why.')],
  ['guesses', t('Guesses'), t('Every direction an AI named, and whether it was right.')],
];

function List({
  what,
  name,
  text,
}: Record<'what' | 'name' | 'text', string>): ReactElement {
  const load = useMutation({
    mutationFn: () => get<ExportedList>(`export?what=${what}`),
    onSuccess: ({ columns, rows }) => {
      const day = new Date().toISOString().slice(0, 10);
      if (rows.length) {
        download(`fxwright-${what}-${day}.csv`, toCsv([columns, ...rows]));
      }
    },
  });
  return (
    <li className="flex items-center gap-3 border-b py-3 first:pt-0 last:border-0">
      <span className="grid min-w-0 flex-1 gap-0.5">
        <b className="font-medium">{name}</b>
        <span className="text-xs text-muted-foreground" aria-live="polite">
          {load.data
            ? load.data.rows.length
              ? t('{n} rows saved', { n: formatNumber(load.data.rows.length, 0) })
              : t('There is nothing in this list yet.')
            : text}
        </span>
        {load.error && <Note tone="bad">{tx(load.error.message)}</Note>}
      </span>
      <ActionButton
        size="sm"
        variant="outline"
        busy={load.isPending}
        onClick={() => load.mutate()}
        aria-label={t('Save {name} as CSV', { name })}
      >
        <Download /> CSV
      </ActionButton>
    </li>
  );
}

/** The journal for a spreadsheet, a tax return, or somebody else’s eyes. */
export const Export = (): ReactElement => (
  <Scroll>
    <ul className="text-sm">
      {LISTS.map(([what, name, text]) => (
        <List key={what} what={what} name={name} text={text} />
      ))}
    </ul>
  </Scroll>
);
