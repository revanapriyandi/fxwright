import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { toast } from 'sonner';

import { runJob } from '@/api/client';
import { useSettings } from '@/api/queries';
import { t } from '@/lib/i18n';

/** Installs what is missing, opens the sign-in page and waits until it is done. */
export function useSignIn(provider: string, account: number) {
  const queries = useQueryClient();
  const { data: settings } = useSettings();
  const [stage, setStage] = useState('');
  const signIn = useMutation({
    mutationFn: async () => {
      if (provider === 'claude' && !settings?.packages.claude) {
        setStage(t('Installing the official Claude package'));
        await runJob('add', { package: 'claude' });
      }
      setStage(t('Continue in the browser window that opens.'));
      await runJob('ai', { provider, account });
    },
    onSuccess: () => {
      toast.success(t('The AI is connected'));
      void queries.invalidateQueries({ queryKey: ['settings'] });
      void queries.invalidateQueries({ queryKey: ['agent'] });
    },
    onError: (error) => toast.error(error.message),
  });
  return { ...signIn, stage };
}
