import type { ReactElement } from 'react';

import { CountdownRing } from '@/components/bot/CountdownRing';
import { headline } from '@/components/bot/headline';
import { useStatus } from '@/components/status';
import { useNow } from '@/lib/useNow';

const SECONDS = { M5: 300, M15: 900, M30: 1800, H1: 3600, H4: 14_400, D1: 86_400 };

function clock(seconds: number): string {
  const left = Math.max(seconds, 0);
  const two = (value: number): string => String(Math.floor(value)).padStart(2, '0');
  const minutes = `${two((left % 3600) / 60)}:${two(left % 60)}`;
  return left >= 3600 ? `${Math.floor(left / 3600)}:${minutes}` : minutes;
}

/** Runs down to the next decision. */
export function Countdown(): ReactElement {
  const status = useStatus();
  const now = useNow();
  const isWaiting = status.bot.running && !status.halted && !status.weekend;
  const lengths = status.markets.map(
    (market) => SECONDS[market.timeframe as keyof typeof SECONDS] ?? 3600,
  );
  const left = status.next_decision - now;
  const progress = isWaiting ? 1 - Math.max(left, 0) / Math.min(...lengths) : 0;
  return (
    <CountdownRing
      state={headline(status).state}
      progress={Math.min(Math.max(progress, 0), 1)}
    >
      <b className="text-xs font-semibold">{isWaiting ? clock(left) : '––:––'}</b>
    </CountdownRing>
  );
}
