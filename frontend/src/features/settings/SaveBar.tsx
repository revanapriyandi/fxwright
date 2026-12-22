import { RotateCw, Save } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { type ReactElement, type ReactNode, useEffect, useState } from 'react';

import { ApiError } from '@/api/client';
import type { Settings } from '@/api/types';
import { ActionButton } from '@/components/ActionButton';
import type { Draft } from '@/components/forms/useDraft';
import { useStatus } from '@/components/status';
import { Button } from '@/components/ui/button';
import { t, tx } from '@/lib/i18n';

import { useSave } from './useSave';

function describe(error: Error): string {
  if (!(error instanceof ApiError) || !error.fields.length) return error.message;
  return error.fields.map(({ message }) => tx(message)).join(' ');
}

/** Ask before unsaved changes are lost by closing the page. */
function useLeaveWarning(active: boolean): void {
  useEffect(() => {
    if (!active) return undefined;
    const warn = (event: BeforeUnloadEvent): void => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [active]);
}

const Bar = ({ text, children }: { text: string; children: ReactNode }): ReactElement => (
  <motion.div
    initial={{ y: 24, opacity: 0 }}
    animate={{ y: 0, opacity: 1 }}
    exit={{ y: 24, opacity: 0 }}
    className="sticky bottom-18 z-10 flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-popover px-4 py-3 text-sm shadow-xl md:bottom-4"
  >
    <p role="status">{text}</p>
    <div className="flex gap-2">{children}</div>
  </motion.div>
);

/** Appears when there is something to save, or to restart for. */
export function SaveBar({ draft, settings }: { draft: Draft; settings: Settings }) {
  const { bot } = useStatus();
  const { save, isSaving, error, restart, isRestarting } = useSave(draft, settings);
  const [loaded] = useState(settings);
  useLeaveWarning(draft.changed);
  // The bot reads its configuration once, when it starts.
  const needsRestart = isRestarting || (bot.running && settings !== loaded);
  const restartText = isRestarting
    ? t('Restarting the AI. This can take a moment.')
    : t('Saved. The AI uses the new settings after a restart.');
  return (
    <AnimatePresence mode="wait">
      {draft.changed && (
        <Bar key="save" text={error ? describe(error) : t('You have unsaved changes.')}>
          <Button variant="outline" onClick={draft.reset}>
            {t('Discard')}
          </Button>
          <ActionButton busy={isSaving} onClick={() => void save()}>
            <Save /> {t('Save changes')}
          </ActionButton>
        </Bar>
      )}
      {!draft.changed && needsRestart && (
        <Bar key="restart" text={restartText}>
          <ActionButton busy={isRestarting} onClick={restart}>
            <RotateCw /> {t('Restart the AI')}
          </ActionButton>
        </Bar>
      )}
    </AnimatePresence>
  ) satisfies ReactElement;
}
