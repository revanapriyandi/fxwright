import type { AccountTrade, Trade } from '@/api/types';
import type { OpenPosition } from '@/components/account/usePositions';

import type { AnyTrade } from './TradeDetail';

export const fromBot = (trade: Trade): AnyTrade => ({
  ...trade,
  opened: trade.created,
  exitPrice: trade.exit_price,
});

export const fromAccount = (trade: AccountTrade): AnyTrade => ({
  ...trade,
  exitPrice: trade.exit_price,
  costs: trade.costs + trade.swap,
});

export const fromPosition = (position: OpenPosition): AnyTrade => ({
  ...position,
  exitPrice: null,
  closed: null,
  pnl: position.profit,
  costs: position.swap,
});
