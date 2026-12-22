import { useEffect, useRef } from 'react';
import { toast } from 'sonner';

import { useAlerts } from '@/api/desk';
import { showMarket } from '@/components/market/active';
import { formatPrice } from '@/lib/format';
import { t } from '@/lib/i18n';

/** Says it when a price alert is reached, whatever page is open. */
export function AlertBell(): null {
  const { data } = useAlerts();
  const known = useRef<Set<string> | null>(null);
  useEffect(() => {
    if (!data) return;
    const fired = data.filter((alert) => alert.fired);
    const before = known.current;
    known.current = new Set(fired.map(({ id }) => id));
    if (!before) return; // reached while the page was closed: the list shows it
    for (const { id, symbol, price, note } of fired) {
      if (before.has(id)) continue;
      toast.info(
        t('{name} has reached {price}', { name: symbol, price: formatPrice(price) }),
        {
          description: note,
          duration: 30_000,
          action: { label: t('Show'), onClick: () => showMarket(symbol) },
        },
      );
    }
  }, [data]);
  return null;
}
