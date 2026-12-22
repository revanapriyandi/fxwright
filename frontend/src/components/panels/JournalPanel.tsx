import { ScrollText } from 'lucide-react';
import type { ReactElement } from 'react';

import { useJournal } from '@/api/desk';
import type { JournalLine } from '@/api/types';
import { Loaded } from '@/components/Loaded';
import { Nothing } from '@/components/Nothing';
import { DataTable } from '@/components/table/DataTable';
import type { Column } from '@/components/table/types';
import { t } from '@/lib/i18n';
import { markJournal } from '@/lib/marks';

const COLUMNS: Column<JournalLine>[] = [
  { title: t('Time'), cell: ({ time }) => time.slice(0, 12) },
  { title: t('Source'), cell: ({ source }) => source, sortBy: (x) => x.source },
  {
    title: t('Message'),
    wide: true,
    cell: ({ text }) => <span title={text}>{text}</span>,
  },
];

function Journal({ source }: { source: 'terminal' | 'experts' }): ReactElement {
  const lines = useJournal(source);
  return (
    <Loaded query={lines}>
      {(rows) =>
        rows.length ? (
          <DataTable
            caption={t('Journal')}
            columns={COLUMNS}
            rows={rows.map((row, i) => ({ ...row, key: rows.length - i }))}
            rowKey={({ key }) => key}
            mark={markJournal}
          />
        ) : (
          <Nothing Icon={ScrollText} title={t('Nothing was written today')} />
        )
      }
    </Loaded>
  );
}

/** What MetaTrader 5 itself wrote down today. */
export const JournalPanel = (): ReactElement => <Journal source="terminal" />;
/** What the robots inside MetaTrader 5 wrote down today. */
export const ExpertsPanel = (): ReactElement => <Journal source="experts" />;
