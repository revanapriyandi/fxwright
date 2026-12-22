import { CandlestickChart, ShoppingCart } from 'lucide-react';
import type { ReactElement } from 'react';
import { useNavigate } from 'react-router';

import { useQuote } from '@/api/live';
import { useCandles } from '@/api/desk';
import type { Instrument } from '@/api/types';
import { TimeChart } from '@/components/charts/TimeChart';
import { Definitions } from '@/components/Definitions';
import { Gain } from '@/components/Gain';
import { Loaded } from '@/components/Loaded';
import { showMarket } from '@/components/market/active';
import { costText, lotText, VERDICTS } from '@/components/market/verdicts';
import { useTicket } from '@/components/trade/context';
import { Button } from '@/components/ui/button';
import { formatChange, formatFixed, formatNumber } from '@/lib/format';
import { t } from '@/lib/i18n';
import { pipSize } from '@/lib/pip';

const HOURS = 168;

/** One market: a week of prices, its rules, and whether it suits this account. */
export function MarketDetail({ market }: { market: Instrument }): ReactElement {
  const { name, digits, high, low, change, group, rating, tradable } = market;
  const quote = useQuote(name);
  const candles = useCandles({ symbol: name, timeframe: 'H1', count: HOURS });
  const navigate = useNavigate();
  const ticket = useTicket();
  const spread = quote ? quote.ask - quote.bid : market.ask - market.bid;
  const opinion = VERDICTS[rating?.verdict ?? 'unknown'];
  return (
    <div className="grid gap-4">
      <Loaded query={candles} size="h-56">
        {({ time, close }) => (
          <TimeChart
            label={t('Price of the last week')}
            className="h-56"
            rows={time.map((when, i) => ({ time: when, price: close[i] }))}
            format={(value) => formatFixed(value, digits)}
            series={[
              { key: 'price', name: t('Price'), color: 'var(--series-1)', area: true },
            ]}
          />
        )}
      </Loaded>
      <p className="rounded-lg bg-muted/50 p-3 text-sm">
        <b>{opinion.name}.</b> {opinion.why}
      </p>
      <div className="grid gap-x-8 sm:grid-cols-2">
        <Definitions
          items={[
            [t('Bid'), formatFixed(quote?.bid ?? market.bid, digits)],
            [t('Ask'), formatFixed(quote?.ask ?? market.ask, digits)],
            [
              t('Change today'),
              <Gain key="c" value={change} text={formatChange(change)} />,
            ],
            [
              t('High and low today'),
              `${formatFixed(high, digits)} / ${formatFixed(low, digits)}`,
            ],
          ]}
        />
        <Definitions
          items={[
            [t('Group'), group || '–'],
            [
              t('Spread'),
              t('{n} pips', { n: formatNumber(spread / pipSize(10 ** -digits), 1) }),
            ],
            [t('Spread, in part of a stop'), rating ? costText(rating) : '–'],
            [t('Lots of a usual trade'), rating ? lotText(rating) : '–'],
          ]}
        />
      </div>
      <div className="flex flex-wrap gap-2">
        <Button
          onClick={() => {
            showMarket(name);
            void navigate(`/market/${encodeURIComponent(name)}`);
          }}
        >
          <CandlestickChart /> {t('Open the chart')}
        </Button>
        {tradable && (
          <Button variant="outline" onClick={() => ticket({ symbol: name })}>
            <ShoppingCart /> {t('New order')}
          </Button>
        )}
      </div>
    </div>
  );
}
