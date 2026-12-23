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

import { useRemoteScreen } from './useRemoteScreen';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  /** The owner says that the account is open there now. */
  onDone: () => void;
}

/** MetaTrader 5 on the server, used from here: press and type as if it stood on this desk. */
export function RemoteScreen({ isOpen, onClose, onDone }: Props): ReactElement {
  const { source, goOn, error, send, press, type } = useRemoteScreen(isOpen);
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
          <button
            type="button"
            tabIndex={-1} // the keys go to the field below
            aria-label={t('The screen of MetaTrader 5')}
            // As large as the window allows, so that nothing has to be scrolled on a desk.
            className="mx-auto block aspect-[5/4] w-full min-w-2xl cursor-default touch-none select-none sm:max-w-[calc((96dvh-12rem)*1.25)]"
            onPointerDown={(event) => {
              event.preventDefault();
              event.currentTarget.setPointerCapture(event.pointerId);
              typing.current?.focus({ preventScroll: true });
              press('down', event);
            }}
            onPointerUp={(event) => press('up', event)}
            onContextMenu={(event) => event.preventDefault()}
          >
            <img
              src={source}
              alt=""
              draggable={false}
              className="block size-full"
              onLoad={goOn}
              onError={goOn}
            />
          </button>
          {/* Takes the keys, and brings up the keyboard of a phone. */}
          <textarea
            ref={typing}
            aria-label={t('Type into MetaTrader 5')}
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            value=""
            className="absolute top-0 left-0 size-px resize-none opacity-0"
            onKeyDown={type}
            // Phones and password managers give text without keys.
            onChange={(event) => send({ kind: 'text', text: event.target.value })}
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
