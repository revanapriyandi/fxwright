// What luck does to a series of trades with fixed odds. Nothing here knows the market.

export interface Odds {
  /** Chance to win, 0 to 1. */
  chance: number;
  /** What a win brings, in multiples of the risk. A loss costs one. */
  reward: number;
  /** Part of the money at risk in each trade, 0 to 1. */
  risk: number;
  trades: number;
  /** A fall from the highest point that ends it, 0 to 1. */
  limit: number;
}

export interface Outlook {
  /** After every trade, as a multiple of the start: a bad, a usual and a good course. */
  courses: { trade: number; bad: number; usual: number; good: number }[];
  /** How often the fall reached the limit. */
  hits: number;
  /** The longest run of losses in a usual course. */
  losses: number;
}

/** A small generator of its own, so that the same numbers give the same picture. */
function randomFrom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

const at = (sorted: ArrayLike<number>, share: number): number =>
  sorted[Math.round(share * (sorted.length - 1))];

export const breakEven = (reward: number): number => 1 / (1 + reward);

export function simulate(odds: Odds, runs = 1000): Outlook {
  const { chance, reward, risk, trades, limit } = odds;
  const next = randomFrom(1);
  const levels = Array.from({ length: trades + 1 }, () => new Float64Array(runs));
  const longest = new Float64Array(runs);
  let hits = 0;
  for (let run = 0; run < runs; run++) {
    let money = 1;
    let top = 1;
    let row = 0;
    let isHit = false;
    levels[0][run] = 1;
    for (let trade = 1; trade <= trades; trade++) {
      const isWon = next() < chance;
      money *= 1 + risk * (isWon ? reward : -1);
      row = isWon ? 0 : row + 1;
      longest[run] = Math.max(longest[run], row);
      top = Math.max(top, money);
      isHit ||= 1 - money / top >= limit;
      levels[trade][run] = money;
    }
    if (isHit) hits += 1;
  }
  const courses = levels.map((level, trade) => {
    level.sort();
    return { trade, bad: at(level, 0.1), usual: at(level, 0.5), good: at(level, 0.9) };
  });
  return { courses, hits: hits / runs, losses: at(longest.sort(), 0.5) };
}
