import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';

import { post } from '@/api/client';
import type { OrderDraft } from '@/api/types';
import { useConfirm } from '@/components/confirm/context';
import { formatGain } from '@/lib/format';
import { t } from '@/lib/i18n';

import type { OpenPosition } from './usePositions';

interface Change {
  action: 'close' | 'modify' | 'cancel';
  ticket: number;
  volume?: number;
  sl?: number;
  tp?: number;
}

/** Orders by hand. The server checks every one of them again. */
export function useTrading() {
  const queries = useQueryClient();
  const confirm = useConfirm();
  const refresh = (): void => {
    void queries.invalidateQueries({ queryKey: ['account'] });
    void queries.invalidateQueries({ queryKey: ['history'] });
  };
  const change = useMutation({
    mutationFn: (body: Change) => post('position', body),
    onSuccess: () => {
      toast.success(t('Done'));
      refresh();
    },
    onError: (error) => toast.error(error.message),
  });
  const place = useMutation({
    mutationFn: (body: OrderDraft & { accept_risk: boolean }) => post('order', body),
    onSuccess: () => {
      toast.success(t('The order has been placed'));
      refresh();
    },
  });
  return {
    change,
    place,
    close: async (position: OpenPosition): Promise<void> => {
      const { symbol, volume, profit, ticket } = position;
      const sure = await confirm({
        title: t('Close {volume} lot {name}?', { volume, name: symbol }),
        text: t('The result at this moment is {amount}. The price can still move.', {
          amount: formatGain(profit),
        }),
        yes: t('Close the position'),
      });
      if (sure) change.mutate({ action: 'close', ticket });
    },
  };
}
