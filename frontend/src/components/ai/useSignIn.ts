import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { toast } from 'sonner';

import { runJob } from '@/api/client';
import { useAppState, useSettings } from '@/api/queries';
import { t } from '@/lib/i18n';

/** Installs what is missing, starts the sign-in and waits until it is done. */
export function useSignIn(provider: string, account: number) {
  const queries = useQueryClient();
  const { data: settings } = useSettings();
  const { data: state } = useAppState();
  const [stage, setStage] = useState('');
  const signIn = useMutation({
    mutationFn: async () => {
      if (provider === 'claude' && !settings?.packages.claude) {
        setStage(t('Installing the official Claude package'));
        await runJob('add', { package: 'claude' });
      }
      setStage(t('Waiting for you to sign in'));
      const { protocol, host, port } = window.location;
      const origin =
        protocol === 'https:' ? `https://${host}` : `http://localhost:${port || 80}`;
      await runJob('ai', { provider, account, origin });
    },
    onSuccess: () => {
      toast.success(t('The AI is connected'));
      void queries.invalidateQueries({ queryKey: ['settings'] });
      void queries.invalidateQueries({ queryKey: ['agent'] });
    },
  });
  // On a server, the page opens here in the browser of the owner instead of over there.
  return { ...signIn, stage, note: signIn.isPending ? (state?.sign_in ?? null) : null };
}
