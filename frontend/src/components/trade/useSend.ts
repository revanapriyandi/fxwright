import { useQuery } from '@tanstack/react-query';

import { post } from '@/api/client';
import type { OrderCheck, OrderDraft } from '@/api/types';
import { useTrading } from '@/components/account/actions';
import { useConfirm } from '@/components/confirm/context';
import { t } from '@/lib/i18n';

/** Checks the order while it is filled in, and sends it after the questions it deserves. */
export function useSend(draft: OrderDraft, onDone: () => void) {
  const { place } = useTrading();
  const confirm = useConfirm();
  // The server applies the same rules again when the order is sent.
  const { data: check, error } = useQuery({
    queryKey: ['order-check', draft],
    queryFn: () => post<OrderCheck>('order/check', draft),
    refetchInterval: 2000,
    retry: false,
  });

  const isSure = async ({
    is_demo,
    above_cap,
    risk_pct,
  }: OrderCheck): Promise<boolean> => {
    if (is_demo && !above_cap) return true;
    return confirm({
      title: is_demo ? t('More risk than your limit') : t('Trade with real money?'),
      text: t('This order can lose {n}% of your equity.', { n: risk_pct.toFixed(1) }),
      yes: t('Place it anyway'),
      danger: true,
      word: is_demo ? undefined : t('REAL MONEY'),
    });
  };

  return {
    check,
    error: place.error ?? error,
    isSending: place.isPending,
    send: async (): Promise<void> => {
      if (!check || !(await isSure(check))) return;
      place.mutate({ ...draft, accept_risk: check.above_cap }, { onSuccess: onDone });
    },
  };
}
