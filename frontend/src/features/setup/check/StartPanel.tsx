import { Play, Send } from 'lucide-react';
import type { ReactElement } from 'react';

import { ActionButton } from '@/components/ActionButton';
import { DraftFields } from '@/components/forms/DraftField';
import { TELEGRAM } from '@/components/forms/fields/telegram';
import { Switch } from '@/components/forms/Switch';
import { TelegramHelp } from '@/components/forms/TelegramHelp';
import { InstallDialog } from '@/components/install/InstallDialog';
import { useInstall } from '@/components/install/useInstall';
import { Note } from '@/components/Note';
import { t } from '@/lib/i18n';

import { Fold } from '../Fold';
import { Limits } from '../Limits';
import type { Setup } from '../types';

function messagesProblem({ draft }: Setup): string | null {
  const given = TELEGRAM.filter(({ path }) => draft.hasSecret(path)).length;
  return given === 1 ? t('Telegram needs both the token and the chat ID.') : null;
}

interface Props {
  setup: Setup;
  /** Every check passed. */
  isSound: boolean;
}

/** What it can cost, and the button that starts it. */
export function StartPanel({ setup, isSound }: Props): ReactElement {
  const { draft, settings, autostart, planning, isReal, practice } = setup;
  const install = useInstall(setup.done);
  const problem = messagesProblem(setup);
  const start = (): void =>
    void install.start({
      values: draft.values,
      secrets: draft.secrets,
      rules: planning.rules,
      isReal,
      autostart: settings.autostart === null ? null : autostart,
    });
  return (
    <div className="grid gap-4 lg:sticky lg:top-20">
      <Limits setup={setup} />
      {isReal && (
        <Note tone="warn">
          {t('This is a real account. You confirm it once more before anything starts.')}
        </Note>
      )}
      {settings.autostart !== null && (
        <div data-rows className="rounded-xl border bg-card px-5 py-1">
          <Switch
            label={t('Start together with Windows')}
            help={t('Keeps it running around the clock, also after an update.')}
            on={autostart}
            onChange={setup.setAutostart}
          />
        </div>
      )}
      <Fold Icon={Send} title={t('Messages on Telegram')} note={t('optional')}>
        <TelegramHelp />
        <DraftFields draft={draft} fields={TELEGRAM} />
      </Fold>
      {problem && <Note tone="bad">{problem}</Note>}
      <InstallDialog install={install} />
      <ActionButton
        size="lg"
        className="h-12 w-full text-base"
        busy={install.busy}
        disabled={Boolean(problem) || !isSound}
        onClick={start}
      >
        <Play /> {practice ? t('Start practising') : t('Start the AI')}
      </ActionButton>
    </div>
  );
}
