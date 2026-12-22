import type { ReactElement } from 'react';

import type { AccountTrade } from '@/api/types';
import { ownerName } from '@/components/account/OwnerBadge';
import { type OpenPosition, usePositions } from '@/components/account/usePositions';
import { useToday } from '@/components/account/useToday';
import { Sparkline } from '@/components/charts/Sparkline';
import { useDetail } from '@/components/detail/context';
import { fromAccount, fromPosition } from '@/components/detail/convert';
import { TradeDetail } from '@/components/detail/TradeDetail';
import { Gain } from '@/components/Gain';
import { formatGain, formatNumber, formatTime } from '@/lib/format';
import { t } from '@/lib/i18n';
import { runningTotal } from '@/lib/runningTotal';

import { Lines, More } from './Lines';

interface Props {
  onClose: () => void;
}

type Traded = Pick<AccountTrade, 'symbol' | 'side' | 'volume' | 'owner'>;

const about = ({ side, volume, owner }: Traded): string =>
  `${side > 0 ? t('Buy') : t('Sell')} ${formatNumber(volume)}, ${ownerName(owner)}`;

const Empty = ({ children }: { children: string }): ReactElement => (
  <p className="py-2 text-xs text-muted-foreground">{children}</p>
);

/** The trades closed today, and how the day went. */
export function TodayCard({ onClose }: Props): ReactElement {
  const show = useDetail();
  const trades = useToday().trades ?? [];
  const open = (trade: AccountTrade): void => {
    onClose();
    show({
      title: t('Trade in {name}', { name: trade.symbol }),
      about: `${ownerName(trade.owner)}, ${t('Ticket {n}', { n: trade.ticket })}`,
      body: <TradeDetail trade={fromAccount(trade)} />,
      ai: { topic: 'trade', facts: trade },
    });
  };
  const oldestFirst = [...trades].reverse().map(({ pnl }) => pnl);
  return (
    <>
      <Sparkline values={[0, ...runningTotal(oldestFirst)]} className="h-16 w-full" />
      {trades.length ? (
        <Lines
          items={trades.map((trade) => ({
            id: trade.ticket,
            name: trade.symbol,
            about: `${formatTime(trade.closed)}, ${about(trade)}`,
            value: <Gain value={trade.pnl} text={formatGain(trade.pnl)} />,
            onOpen: () => open(trade),
          }))}
        />
      ) : (
        <Empty>{t('Nothing was closed today.')}</Empty>
      )}
      <More to="/performance" onClose={onClose}>
        {t('Open the performance')}
      </More>
    </>
  );
}

/** Every open position with its result at this moment. */
export function OpenCard({ onClose }: Props): ReactElement {
  const show = useDetail();
  const positions = usePositions();
  const open = (position: OpenPosition): void => {
    onClose();
    show({
      title: t('Open trade in {name}', { name: position.symbol }),
      about: t('Ticket {n}', { n: position.ticket }),
      body: <TradeDetail trade={fromPosition(position)} />,
      ai: { topic: 'position', facts: position },
    });
  };
  return (
    <>
      {positions.length ? (
        <Lines
          items={positions.map((position) => ({
            id: position.ticket,
            name: position.symbol,
            about: about(position),
            value: <Gain value={position.profit} text={formatGain(position.profit)} />,
            onOpen: () => open(position),
          }))}
        />
      ) : (
        <Empty>{t('No open positions')}</Empty>
      )}
      <More to="/market" onClose={onClose}>
        {t('Open the terminal')}
      </More>
    </>
  );
}
