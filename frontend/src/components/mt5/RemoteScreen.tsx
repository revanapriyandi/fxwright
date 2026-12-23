import { Check, Keyboard } from 'lucide-react';
import { type ReactElement, useRef } from 'react';

import { Note } from '@/components/Note';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { t } from '@/lib/i18n';

import { ScreenView } from './ScreenView';
import { useRemoteScreen } from './useRemoteScreen';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  /** The owner says that the account is open there now. */
  onDone: () => void;
}

/** MetaTrader 5 on the server, used from here: press and type as if it stood on this desk. */
export function RemoteScreen({ isOpen, onClose, onDone }: Props): ReactElement {
  const screen = useRemoteScreen(isOpen);
  const { error } = screen;
  const typing = useRef<HTMLTextAreaElement>(null);
  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        className="flex max-h-[96dvh] flex-col gap-3 sm:w-fit sm:min-w-2xl sm:max-w-[96vw]"
        // Escape belongs to the terminal while the screen is in use.
        onEscapeKeyDown={(event) => event.preventDefault()}
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          typing.current?.focus();
        }}
      >
        <DialogHeader>
          <DialogTitle>{t('MetaTrader 5 on the server')}</DialogTitle>
          <DialogDescription>
            {t(
              'Press and type here as in the program itself. Choose your broker, then "Connect with an existing trade account".',
            )}
          </DialogDescription>
        </DialogHeader>
        <div className="relative min-h-0 flex-1 overflow-auto rounded-lg border bg-black sm:w-[min(92vw,calc((96dvh-12rem)*1.25))] focus-within:ring-2 focus-within:ring-ring">
          <ScreenView
            screen={screen}
            typing={typing}
            isInUse
            // As large as the window allows, so that nothing has to be scrolled on a desk.
            className="w-full min-w-2xl sm:max-w-[calc((96dvh-12rem)*1.25)]"
          />
        </div>
        {error && <Note tone="bad">{error}</Note>}
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            className="sm:hidden"
            onClick={() => typing.current?.focus()}
          >
            <Keyboard /> {t('Keyboard')}
          </Button>
          <p className="text-xs text-muted-foreground max-sm:hidden">
            {t('What you type goes straight to the terminal and is kept nowhere.')}
          </p>
          <Button className="ml-auto" onClick={onDone}>
            <Check /> {t('I am logged in, continue')}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
