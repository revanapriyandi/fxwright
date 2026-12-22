import { useMemo } from 'react';

import { useFunds } from '@/api/live';
import { useAccount } from '@/api/desk';
import type { AccountPosition } from '@/api/types';
import { useStatus } from '@/components/status';

export interface OpenPosition extends AccountPosition {
  /** Which strategy opened it, for positions of the bot. */
  strategy: string | null;
  risk: number | null;
}

/** Every open position, whoever opened it, with its result at this moment. */
export function usePositions(): OpenPosition[] {
  const { positions: mine, markets } = useStatus();
  const { data } = useAccount();
  const profits = useFunds()?.profits;
  return useMemo(() => {
    const byTicket = new Map(mine.map((one) => [one.ticket, one]));
    if (data) {
      return data.positions.map((one) => ({
        ...one,
        profit: profits?.[one.ticket] ?? one.profit,
        strategy: byTicket.get(one.ticket)?.strategy ?? null,
        risk: byTicket.get(one.ticket)?.risk_money ?? null,
      }));
    }
    // Practice mode: only the bot knows its simulated account.
    return mine.map((one) => ({
      ...one,
      ticket: one.ticket ?? 0,
      price: one.price ?? 0,
      now: markets.find(({ symbol }) => symbol === one.symbol)?.price ?? 0,
      profit: one.profit ?? 0,
      swap: 0,
      owner: 'bot' as const,
      comment: '',
      risk: one.risk_money,
    }));
  }, [mine, markets, data, profits]);
}
