// The balance, worked out backwards from today, so that every line adds up to the last cent.
import type { LedgerEntry } from '@/api/types';

export const amountOf = ({ result, swap, costs }: LedgerEntry): number =>
  result + swap + costs;

export interface Sums {
  /** The balance before the first entry. */
  start: number;
  deposits: number;
  withdrawals: number;
  result: number;
  swap: number;
  costs: number;
}

export function sumUp(ledger: LedgerEntry[], balance: number): Sums {
  const sums = { deposits: 0, withdrawals: 0, result: 0, swap: 0, costs: 0 };
  let total = 0;
  for (const entry of ledger) {
    total += amountOf(entry);
    sums.swap += entry.swap;
    sums.costs += entry.costs;
    if (entry.kind === 'trade') sums.result += entry.result;
    else if (entry.result > 0) sums.deposits += entry.result;
    else sums.withdrawals += entry.result;
  }
  return { start: balance - total, ...sums };
}

/** The balance over time as steps: it stands still between two entries. */
export function steps(
  ledger: LedgerEntry[],
  balance: number,
  now: number,
): { time: number; balance: number }[] {
  const points = [{ time: now, balance }];
  let value = balance;
  // From the newest entry to the oldest.
  for (const entry of [...ledger].sort((a, b) => b.time - a.time)) {
    points.push({ time: entry.time, balance: value });
    value -= amountOf(entry);
    points.push({ time: entry.time - 1, balance: value });
  }
  return points.reverse();
}
