import { Plug, Play, RotateCw } from 'lucide-react';
import type { ReactElement } from 'react';

import { ActionButton } from '@/components/ActionButton';
import { Button } from '@/components/ui/button';
import { DialogFooter } from '@/components/ui/dialog';
import { t } from '@/lib/i18n';

interface Props {
  /** Real: only through the setup. Search: nothing connected yet. Trouble: connected, but not usable. Ready: go ahead. */
  step: 'search' | 'trouble' | 'real' | 'ready';
  isConnecting: boolean;
  isInstalling: boolean;
  onClose: () => void;
  onConnect: () => void;
  onCustomize: () => void;
  onStart: () => void;
}

/** The buttons of the connection window. The next step is always the last one. */
export function ConnectActions(props: Props): ReactElement {
  const { step, isConnecting, isInstalling } = props;
  const isBusy = isConnecting || isInstalling;
  return (
    <DialogFooter>
      <Button variant="ghost" disabled={isBusy} onClick={props.onClose}>
        {t('Not now')}
      </Button>
      {step === 'ready' ? (
        <>
          <Button variant="outline" disabled={isBusy} onClick={props.onCustomize}>
            {t('Adjust it first')}
          </Button>
          <ActionButton busy={isInstalling} onClick={props.onStart}>
            <Play /> {t('Use it and start the AI')}
          </ActionButton>
        </>
      ) : step === 'real' ? (
        <ActionButton onClick={props.onCustomize}>
          <Play /> {t('Set it up step by step')}
        </ActionButton>
      ) : (
        <ActionButton busy={isConnecting} onClick={props.onConnect}>
          {step === 'trouble' ? <RotateCw /> : <Plug />}
          {step === 'trouble' ? t('Check again') : t('Connect')}
        </ActionButton>
      )}
    </DialogFooter>
  );
}
