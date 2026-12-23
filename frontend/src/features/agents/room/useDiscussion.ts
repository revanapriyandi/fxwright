import { useState } from 'react';

import { useCandles } from '@/api/desk';
import { useTeam, useTeamLive } from '@/api/team';
import type { Member, TeamLive } from '@/api/types/team';
import { useStatus } from '@/components/status';
import { formatPrice } from '@/lib/format';

import { BARS } from './bars';
import { withTalk } from './conversation';
import { sceneryOf, type Seated, speakerOf, stepsOf } from './scenery';
import type { Scenery } from './stage';

/** The market under discussion: one with work first, then the latest one. */
function currentOf(live: TeamLive | undefined, markets: string[]): string {
  const rounds = Object.entries(live?.rounds ?? {}).sort(
    ([, a], [, b]) => b.started - a.started,
  );
  const busy = rounds.find(([, { ended }]) => ended === null);
  return (busy ?? rounds[0])?.[0] ?? markets[0] ?? '';
}

interface Discussion {
  members: Member[] | undefined;
  markets: string[];
  /** Empty while the room follows the work. */
  market: string;
  setMarket: (market: string) => void;
  symbol: string;
  /** Everybody in the room, with the latest words. */
  people: Seated[];
  speaker: string | undefined;
  scenery: Scenery;
}

/** Everything the bot reports about one market. `picked` is the agent the owner wants to hear. */
export function useDiscussion(picked: string | null, isInside: boolean): Discussion {
  const { data: live } = useTeamLive();
  const { data: team } = useTeam();
  const status = useStatus();
  const [market, setMarket] = useState('');
  const markets = status.markets.map(({ symbol }) => symbol);
  const symbol = market || currentOf(live, markets);
  const round = live?.rounds[symbol];
  const row = status.markets.find((one) => one.symbol === symbol);
  const { data: candles } = useCandles({
    symbol,
    timeframe: row?.timeframe ?? 'H1',
    count: BARS,
  });
  const steps = stepsOf(round, team);
  const people = withTalk(steps, live, symbol, {
    isInside,
    isRunning: status.bot.running,
  });
  const speaker = picked ?? speakerOf(people, round?.ended !== null)?.id;
  const isAsleep = !status.bot.running;
  const scene = sceneryOf(
    { steps, people, round },
    { speaker, focus: picked },
    symbol,
    isAsleep,
  );
  const price = candles ? formatPrice(candles.close.at(-1)) : '';
  const scenery = { ...scene, candles, notice: { ...scene.notice, price } };
  const { members } = team ?? {};
  return { members, markets, market, setMarket, symbol, people, speaker, scenery };
}
