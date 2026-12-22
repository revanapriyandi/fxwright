import { ChartLine } from 'lucide-react';
import { type ReactElement, useMemo, useState } from 'react';

import { useReport } from '@/api/queries';
import type { Report } from '@/api/types';
import { type Row, TimeChart } from '@/components/charts/TimeChart';
import { Choice } from '@/components/Choice';
import { Loaded } from '@/components/Loaded';
import { Nothing } from '@/components/Nothing';
import { formatNumber, formatPercent } from '@/lib/format';
import { t } from '@/lib/i18n';

import { period } from './period';

type Kind = 'equity' | 'drawdown';

const KINDS: [Kind, string][] = [
  ['equity', t('Equity')],
  ['drawdown', t('Drawdown')],
];

const COLOR = { equity: 'var(--series-1)', drawdown: 'var(--down)' };

/** A quiet account moves by cents, and the axis must not repeat one number. */
function formatOf(kind: Kind, rows: Row[]): (value: number) => string {
  if (kind === 'drawdown') return (value) => formatPercent(value);
  const values = rows.map(({ equity }) => equity ?? 0);
  const range = Math.max(...values) - Math.min(...values);
  return (value) => formatNumber(value, range < 10 ? 2 : 0);
}

function Curve({ report }: { report: Report }): ReactElement {
  const [kind, setKind] = useState<Kind>('equity');
  const rows = useMemo<Row[]>(
    () => report.equity.map(([time, equity, drawdown]) => ({ time, equity, drawdown })),
    [report],
  );
  if (rows.length < 2) {
    return (
      <Nothing Icon={ChartLine} title={t('The curve starts here')}>
        {t('The AI notes your equity every five minutes while it runs.')}
      </Nothing>
    );
  }
  const name = kind === 'equity' ? t('Equity') : t('Drawdown');
  return (
    <div className="flex h-full flex-col p-2">
      <Choice label={t('View')} options={KINDS} value={kind} onPick={setKind} />
      <div className="min-h-0 flex-1">
        <TimeChart
          label={name}
          rows={rows}
          zero={kind === 'drawdown'}
          format={formatOf(kind, rows)}
          series={[{ key: kind, name, color: COLOR[kind], area: true }]}
        />
      </div>
    </div>
  );
}

/** The curve of the account, and how far it fell below its highest point. */
export function EquityPanel(): ReactElement {
  const report = useReport({ days: Number(period.use()) });
  return <Loaded query={report}>{(data) => <Curve report={data} />}</Loaded>;
}
