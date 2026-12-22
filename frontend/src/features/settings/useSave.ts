import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';

import { post, restartBot } from '@/api/client';
import type { Settings } from '@/api/types';
import { useConfirm } from '@/components/confirm/context';
import { ALONE_WITH_REAL_MONEY, REAL_ACCOUNT } from '@/components/confirm/live';
import type { Draft } from '@/components/forms/useDraft';
import { lang, t } from '@/lib/i18n';
import { setPath } from '@/lib/path';

interface Save {
  save: () => Promise<void>;
  isSaving: boolean;
  error: Error | null;
  restart: () => void;
  isRestarting: boolean;
}

/** Saves the draft, and makes sure nobody switches to real money by accident. */
export function useSave(draft: Draft, settings: Settings): Save {
  const queries = useQueryClient();
  const confirm = useConfirm();

  const save = useMutation({
    mutationFn: (config: object) =>
      post<Settings>('settings', { config, secrets: draft.secrets, language: lang }),
    onSuccess: (saved) => {
      queries.setQueryData(['settings'], saved);
      void queries.invalidateQueries({ queryKey: ['state'] });
      toast.success(t('Saved'));
    },
    onError: (error) => draft.reject(error),
  });
  const restart = useMutation({
    mutationFn: restartBot,
    onSuccess: () => {
      toast.success(t('The AI is starting'));
      return queries.invalidateQueries();
    },
    onError: (error) => toast.error(error.message),
  });

  const isLive = draft.get('mode') === 'live';
  const goesLive = isLive && settings.values.mode !== 'live';
  const isAlone = isLive && draft.get('agent.permission') === 'act';
  const { accept_live_risk: wasAlone } = settings.values.agent as {
    accept_live_risk: boolean;
  };
  return {
    save: async () => {
      if (goesLive && !(await confirm(REAL_ACCOUNT))) return;
      if (isAlone && !wasAlone && !(await confirm(ALONE_WITH_REAL_MONEY))) return;
      const values = setPath(draft.values, 'accept_live_risk', isLive);
      save.mutate(setPath(values, 'agent.accept_live_risk', isAlone));
    },
    isSaving: save.isPending,
    error: save.error,
    restart: () => restart.mutate(),
    isRestarting: restart.isPending,
  };
}
