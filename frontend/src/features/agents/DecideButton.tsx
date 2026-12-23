import { Sparkles } from 'lucide-react';
import type { ReactElement } from 'react';
import { toast } from 'sonner';

import { isActive, useDecideNow, useTeamLive } from '@/api/team';
import { ActionButton } from '@/components/ActionButton';
import { useStatus } from '@/components/status';
import { t } from '@/lib/i18n';

/** Asks the team for an answer right away, without waiting for the bar to close. */
export function DecideButton(): ReactElement {
  const { data: live } = useTeamLive();
  const { bot } = useStatus();
  const decide = useDecideNow();
  return (
    <ActionButton
      size="sm"
      busy={decide.isPending || isActive(live)}
      disabled={!bot.running}
      onClick={() =>
        decide.mutate(undefined, { onError: ({ message }) => toast.error(message) })
      }
    >
      <Sparkles /> {t('Decide now')}
    </ActionButton>
  );
}
