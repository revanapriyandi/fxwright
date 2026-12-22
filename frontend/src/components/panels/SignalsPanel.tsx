import { CandlestickChart, ShoppingCart } from 'lucide-react';
import type { ReactElement } from 'react';

import { useWatch } from '@/api/live';
import type { MarketRow } from '@/api/types';
import { Sparkline } from '@/components/charts/Sparkline';
import { Scroll } from '@/components/desk/Scroll';
import { Gain } from '@/components/Gain';
import { AddMarket } from '@/components/market/AddMarket';
import { activeChart, showMarket } from '@/components/market/active';
import { LivePrice } from '@/components/market/LivePrice';
import { RightClick } from '@/components/menu/RightClick';
import { SignalBars } from '@/components/SignalBars';
import { useStatus } from '@/components/status';
import { MarkSign } from '@/components/table/MarkSign';
import { useTicket } from '@/components/trade/context';
import { Badge } from '@/components/ui/badge';
import { formatChange } from '@/lib/format';
import { t } from '@/lib/i18n';
import { REGIMES } from '@/lib/regimes';
import { cn } from '@/lib/utils';

const LOOK =
  '@container grid w-full grid-cols-[minmax(0,1fr)] gap-2 border-l-2 border-transparent px-3 py-2.5 text-left outline-none hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset';

function Market({ market }: { market: MarketRow }): ReactElement {
  const { symbol, price, change, curve, regime, buy, sell, threshold } = market;
  const isChosen = activeChart.use().symbol === symbol;
  const ticket = useTicket();
  const mood = REGIMES[regime ?? ''];
  const show = (): void => showMarket(symbol, { timeframe: market.timeframe });
  const hasSignal = threshold !== null && Math.max(buy ?? 0, sell ?? 0) >= threshold;
  return (
    <RightClick
      menu={() => [
        {
          text: t('Show {name} in the main chart', { name: symbol }),
          Icon: CandlestickChart,
          run: show,
        },
        { text: t('New order'), Icon: ShoppingCart, run: () => ticket({ symbol }) },
      ]}
    >
      <li>
        <button
          type="button"
          aria-pressed={isChosen}
          onClick={show}
          className={cn(
            LOOK,
            hasSignal && 'bg-primary/8',
            isChosen && 'border-primary bg-accent/50',
          )}
        >
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
            <b className="text-sm font-semibold">
              {hasSignal && (
                <MarkSign
                  mark={{
                    tone: 'info',
                    text: t('The AI sees enough chance for a trade.'),
                  }}
                />
              )}
              {symbol}
            </b>
            <LivePrice symbol={symbol} fallback={price} />
            <Gain value={change} text={formatChange(change)} />
            <Sparkline
              values={curve}
              className="hidden h-5 w-0 min-w-0 flex-1 @3xs:block"
            />
            {mood && (
              <Badge variant="secondary" className="ml-auto">
                {mood.name}
              </Badge>
            )}
          </span>
          {buy !== null && sell !== null && threshold !== null ? (
            <SignalBars buy={buy} sell={sell} threshold={threshold} />
          ) : (
            <span className="text-xs text-muted-foreground">
              {t('The AI has no estimate yet.')}
            </span>
          )}
        </button>
      </li>
    </RightClick>
  );
}

/** The chance the AI sees in every market of the bot. A click shows it in the main chart. */
export function SignalsPanel(): ReactElement {
  const { markets } = useStatus();
  useWatch(markets.map(({ symbol }) => symbol));
  return (
    <Scroll className="p-0">
      <ul className="divide-y">
        {markets.map((market) => (
          <Market key={market.symbol} market={market} />
        ))}
      </ul>
      <div className="border-t p-3">
        <AddMarket />
      </div>
    </Scroll>
  );
}
