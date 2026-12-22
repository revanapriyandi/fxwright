import { ListChecks, OctagonX, Play, ShieldCheck } from 'lucide-react';
import type { ReactElement } from 'react';

import { ActionButton } from '@/components/ActionButton';
import { isGettingReady, startupHidden } from '@/components/bot/startup';
import { useControls } from '@/components/bot/useControls';
import { useStatus } from '@/components/status';
import { Button } from '@/components/ui/button';
import { t } from '@/lib/i18n';

/** The switches of the bot. Only what makes sense now is offered. */
export function Controls(): ReactElement {
  const status = useStatus();
  const { busy, start, halt, resume } = useControls(status);
  const { bot, halted, positions } = status;
  const isChanging = bot.starting || bot.stopping;
  if (isGettingReady(status)) {
    return (
      <Button size="sm" variant="outline" onClick={() => startupHidden.set(false)}>
        <ListChecks /> {t('Show the steps')}
      </Button>
    );
  }
  return (
    <div className="flex flex-wrap gap-1.5">
      {halted && (
        <ActionButton size="sm" busy={busy} onClick={() => void resume()}>
          <ShieldCheck /> {t('Allow trading again')}
        </ActionButton>
      )}
      {!isChanging && !bot.running && (
        <ActionButton
          size="sm"
          variant={halted ? 'outline' : 'default'}
          busy={busy}
          onClick={start}
        >
          <Play /> {t('Start the AI')}
        </ActionButton>
      )}
      {!halted && (bot.running || positions.length > 0) && (
        <ActionButton
          size="sm"
          variant="destructive"
          busy={busy}
          onClick={() => void halt()}
        >
          <OctagonX /> {t('Close all and halt')}
        </ActionButton>
      )}
    </div>
  );
}
