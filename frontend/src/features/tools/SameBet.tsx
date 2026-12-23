import type { ReactElement } from 'react';

import type { Strength } from '@/api/types';
import { formatNumber } from '@/lib/format';
import { t } from '@/lib/i18n';

const CLEAR = 0.5;

interface Props {
  rows: Strength['together'];
  markets: string[];
}

/** Two markets that move together double the risk, although the list shows two trades. */
export function SameBet({ rows, markets }: Props): ReactElement | null {
  if (markets.length < 2) return null;
  const clear = rows.filter((row) => Math.abs(row.together) >= CLEAR);
  return (
    <section className="grid gap-2 border-t pt-4">
      <h2 className="font-medium">{t('Your markets, last three months')}</h2>
      {clear.length ? (
        <ul className="grid gap-1.5">
          {clear.map(({ a, b, together }) => (
            <li key={`${a}-${b}`} className="flex justify-between gap-3">
              <span>
                {together > 0
                  ? t('{a} and {b} mostly move the same way', { a, b })
                  : t('{a} and {b} mostly move against each other', { a, b })}
              </span>
              <span className="tabular-nums">{formatNumber(together)}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-muted-foreground">
          {t('No two of them move closely together, so each trade is a bet of its own.')}
        </p>
      )}
    </section>
  );
}
