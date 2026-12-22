import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { ReactElement } from 'react';
import { Link } from 'react-router';
import { toast } from 'sonner';

import { searchModels } from '@/api/ai';
import { post } from '@/api/client';
import { useSettings } from '@/api/queries';
import type { AiConnection, AiProvider } from '@/api/types';
import { ActionButton } from '@/components/ActionButton';
import { Button } from '@/components/ui/button';
import { t } from '@/lib/i18n';

import { AiLogo } from './AiLogo';
import { REASONS } from './providers';

/** Adds a provider that can already answer to the list. */
function useChoose() {
  const queries = useQueryClient();
  const { data: settings } = useSettings();
  return useMutation({
    mutationFn: async ({ id, first }: AiProvider) => {
      const blank = { provider: id, account: 1, url: '', light: false, enabled: true };
      const model = first || (await searchModels({ ...blank, model: '' }, {}, ''))[0]?.id;
      if (!settings || !model) throw new Error(t('This provider offers no model.'));
      const { values } = settings;
      const { connections } = values.ai as { connections: AiConnection[] };
      const ai = { connections: [...connections, { ...blank, model }] };
      await post('settings', { config: { ...values, ai } });
    },
    onSuccess: () => {
      toast.success(t('The AI is connected'));
      void queries.invalidateQueries();
    },
    onError: (error) => toast.error(error.message),
  });
}

/** The shortest way to an AI: what is found on this computer first. */
export function QuickConnect({ onLeave }: { onLeave?: () => void }): ReactElement | null {
  const { data: settings } = useSettings();
  const choose = useChoose();
  if (!settings) return null;
  const found = settings.ai.filter(
    ({ accounts, id }) => accounts.length && id !== 'ollama',
  );
  return (
    <div className="grid gap-2">
      {found.map((one) => (
        <ActionButton
          key={one.id}
          className="h-auto justify-start gap-3 py-2 text-left"
          variant="outline"
          busy={choose.isPending}
          onClick={() => choose.mutate(one)}
        >
          <AiLogo id={one.id} />
          <span className="grid flex-1">
            {t('Use {name}', { name: one.name })}
            <small className="font-normal text-muted-foreground">{REASONS[one.id]}</small>
          </span>
        </ActionButton>
      ))}
      <Button asChild variant={found.length ? 'ghost' : 'default'} size="sm">
        <Link to="/settings/ai" onClick={onLeave}>
          {t('All AI providers')}
        </Link>
      </Button>
    </div>
  );
}
