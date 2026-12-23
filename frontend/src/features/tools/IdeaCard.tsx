import { ChevronDown } from 'lucide-react';
import type { ReactElement, ReactNode } from 'react';

import type { Idea } from '@/api/types';
import { StatusBadge } from '@/components/StatusBadge';
import { formatDate, formatNumber, formatPercent, formatR } from '@/lib/format';
import { t, tx } from '@/lib/i18n';

const Figure = ({ name, value }: { name: string; value: string }): ReactElement => (
  <div>
    <dt className="text-xs text-muted-foreground">{name}</dt>
    <dd className="text-sm font-semibold tabular-nums">{value}</dd>
  </div>
);

/** One idea and what became of it. The reason and the figures wait behind a click. */
export function IdeaCard({
  idea,
  children,
}: {
  idea: Idea;
  children?: ReactNode;
}): ReactElement {
  const { name, passed, is_final, after_costs, coin_as_good, why, what, reasons } = idea;
  const verdict = is_final
    ? passed
      ? t('Holds on new days')
      : t('Does not hold')
    : passed
      ? t('Passed')
      : t('Failed');
  return (
    <li className="border-b last:border-0">
      <details className="group">
        <summary className="flex cursor-pointer list-none items-center gap-3 rounded-md px-1 py-2.5 outline-none hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring">
          <StatusBadge tone={passed ? 'good' : 'bad'} text={verdict} />
          <span className="grid min-w-0 flex-1 leading-tight">
            <b className="truncate text-sm font-medium">{name}</b>
            <small className="text-xs text-muted-foreground">
              {formatDate(idea.time)}
              {what && ` · ${what.symbols.join(', ')}`}
            </small>
          </span>
          <span className="text-sm font-semibold tabular-nums">
            {formatR(after_costs)}
          </span>
          <ChevronDown
            aria-hidden
            className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180"
          />
        </summary>
        <div className="grid gap-3 px-1 pt-1 pb-4 text-sm">
          {why && <p className="max-w-prose leading-relaxed">{why}</p>}
          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Figure name={t('Trades')} value={formatNumber(idea.trades, 0)} />
            <Figure name={t('Before costs')} value={formatR(idea.before_costs)} />
            <Figure name={t('After costs')} value={formatR(after_costs)} />
            <Figure
              name={t('A coin was as good')}
              value={coin_as_good === null ? '–' : formatPercent(coin_as_good * 100, 0)}
            />
          </dl>
          {reasons.length > 0 && (
            <ul className="list-disc pl-4 text-xs leading-relaxed text-muted-foreground">
              {reasons.map((reason) => (
                <li key={reason}>{tx(reason)}</li>
              ))}
            </ul>
          )}
          {children}
        </div>
      </details>
    </li>
  );
}
