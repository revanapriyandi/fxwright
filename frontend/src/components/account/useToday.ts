import { useAccountHistory } from '@/api/desk';
import type { AccountTrade } from '@/api/types';
import { useStatus } from '@/components/status';

const midnight = (): number => new Date().setHours(0, 0, 0, 0) / 1000;

export interface Today {
  pnl: number;
  /** Null in practice mode, where only the sum is known. */
  trades: AccountTrade[] | null;
}

/** What was closed today, whoever opened it. */
export function useToday(): Today {
  const { today } = useStatus();
  const { data } = useAccountHistory(1);
  if (!data) return { pnl: today.pnl, trades: null };
  const trades = data.trades.filter(({ closed }) => closed >= midnight());
  return { pnl: trades.reduce((sum, { pnl }) => sum + pnl, 0), trades };
}
