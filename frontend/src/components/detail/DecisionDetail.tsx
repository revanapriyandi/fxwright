import { type ReactElement, useState } from 'react';

import type { Decision } from '@/api/types';
import { OutcomeBadge } from '@/components/OutcomeBadge';
import { t, tx } from '@/lib/i18n';

import { TradeDetail } from './TradeDetail';

/** Every reason of the bot, and the prices it was looking at. */
export function DecisionDetail({ decision }: { decision: Decision }): ReactElement {
  const { symbol, outcome, reasons, time } = decision;
  return (
    <div className="grid gap-4">
      <OutcomeBadge value={outcome} />
      <div className="grid gap-1 text-sm">
        <h3 className="font-medium">{t('Reasons')}</h3>
        <ul className="grid list-disc gap-1 pl-5 text-muted-foreground">
          {reasons.map((reason) => (
            <li key={reason}>{tx(reason)}</li>
          ))}
        </ul>
      </div>
      <Around symbol={symbol} time={time} />
    </div>
  );
}

const DAY = 86_400;

/** The market from a day before the decision to a few hours after it. */
function Around({ symbol, time }: { symbol: string; time: number }): ReactElement {
  const [now] = useState(() => Date.now() / 1000);
  const trade = {
    symbol,
    side: 1,
    volume: 0,
    price: null,
    exitPrice: null,
    opened: time - DAY / 2,
    closed: Math.min(time + DAY / 4, now),
    pnl: null,
  };
  return <TradeDetail trade={trade} onlyCourse />;
}
