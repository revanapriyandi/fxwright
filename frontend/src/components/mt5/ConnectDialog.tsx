import { type ReactElement, useState } from 'react';

import type { Settings, Terminals } from '@/api/types';
import { Stages } from '@/components/install/Stages';
import { useInstall } from '@/components/install/useInstall';
import { adopt, firstValues, type Found } from '@/components/install/values';
import { Loading } from '@/components/Loading';
import { Note } from '@/components/Note';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { t } from '@/lib/i18n';

import { AccountPlan, AccountTrouble, isUsable } from './AccountPlan';
import { ConnectActions } from './ConnectActions';
import { TerminalChoice } from './TerminalChoice';
import { useProbe } from './useProbe';

interface Props {
  settings: Settings;
  offer: Terminals;
  onClose: () => void;
  onDone: () => void;
  /** Go through the installer with this account instead. */
  onCustomize: (found: Found) => void;
}

const TEXTS = {
  search: [
    t('MetaTrader 5 found. Connect it?'),
    t(
      'FXWright reads the account and its markets and sets everything up by itself. No order is sent.',
    ),
  ],
  found: [
    t('Use this account?'),
    t('These settings follow from the account. You can change them later.'),
  ],
};

function stepOf(found: Found | undefined): 'search' | 'trouble' | 'real' | 'ready' {
  if (!found) return 'search';
  if (!found.probe.is_demo) return 'real';
  return isUsable(found) ? 'ready' : 'trouble';
}

/** Finds MetaTrader 5, asks before connecting, and sets the bot up for the account. */
export function ConnectDialog(props: Props): ReactElement {
  const { settings, offer, onClose, onDone, onCustomize } = props;
  const [picked, setPicked] = useState(offer.terminals[0]);
  const probe = useProbe(offer.connector);
  const install = useInstall(onDone);
  const found = probe.data;
  const [title, text] = found ? TEXTS.found : TEXTS.search;
  const isBusy = probe.isPending || install.busy;

  const start = (account: Found): void =>
    void install.start({
      values: adopt(firstValues(settings), settings, account),
      secrets: {},
      // Around the clock from the first day; later the choice made before stays.
      autostart: settings.configured || settings.autostart === null ? null : true,
    });

  return (
    <Dialog open onOpenChange={(open) => !open && !isBusy && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{text}</DialogDescription>
        </DialogHeader>
        <div className="grid gap-3" aria-live="polite">
          {found ? (
            <>
              <AccountPlan
                found={found}
                values={adopt(firstValues(settings), settings, found)}
              />
              <AccountTrouble {...found} />
            </>
          ) : (
            <TerminalChoice
              terminals={offer.terminals}
              chosen={picked}
              onPick={setPicked}
            />
          )}
          {probe.isPending && <Loading text={probe.stage} />}
          {probe.error && <Note tone="bad">{probe.error.message}</Note>}
          <Stages {...install} />
        </div>
        <ConnectActions
          step={stepOf(found)}
          isConnecting={probe.isPending}
          isInstalling={install.busy}
          onClose={onClose}
          onConnect={() => probe.mutate(picked)}
          onCustomize={() => found && onCustomize(found)}
          onStart={() => found && start(found)}
        />
      </DialogContent>
    </Dialog>
  );
}
