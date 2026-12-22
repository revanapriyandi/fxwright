import { useMemo } from 'react';

import { useModels } from '@/api/queries';
import { useStatus } from '@/components/status';
import { formatNumber } from '@/lib/format';
import { t } from '@/lib/i18n';

/** What the tests on unseen prices say about each strategy, in a few words. */
export function useStrategyAdvice(): Partial<Record<string, string>> {
  const { learned } = useStatus();
  const { data } = useModels(learned);
  return useMemo(() => {
    const advice: Partial<Record<string, string>> = {};
    const factors = new Map<string, number>();
    for (const { strategy, symbol, qualified, gate } of data ?? []) {
      if (qualified)
        advice[strategy] = t('Recommended: proven in {name}', { name: symbol });
      const factor = gate.find(({ id }) => id === 'profit_factor')?.value ?? 0;
      factors.set(strategy, Math.max(factors.get(strategy) ?? 0, factor));
    }
    const [best] = [...factors].toSorted(([, a], [, b]) => b - a);
    if (best && !Object.keys(advice).length) {
      const factor = formatNumber(best[1]);
      advice[best[0]] = t('Closest to proving itself, profit factor {n}', { n: factor });
    }
    return advice;
  }, [data]);
}
