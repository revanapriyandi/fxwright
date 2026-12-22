import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';

import { post } from '@/api/client';
import type { Alert } from '@/api/types';
import { t } from '@/lib/i18n';

type NewAlert = Pick<Alert, 'symbol' | 'price' | 'note'>;

/** Sets a price alert and confirms it. */
export function useAlertAdder(): (alert: NewAlert) => void {
  const queries = useQueryClient();
  const add = useMutation({
    mutationFn: (alert: NewAlert) => post<Alert[]>('alerts', alert),
    onSuccess: (all) => {
      queries.setQueryData(['alerts'], all);
      toast.success(t('The alert is set'));
    },
    onError: (error) => toast.error(error.message),
  });
  return add.mutate;
}
