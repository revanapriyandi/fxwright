import type { ReactElement, RefObject } from 'react';

import { t } from '@/lib/i18n';
import { cn } from '@/lib/utils';

import type { RemoteScreenState } from './useRemoteScreen';

interface Props {
  screen: RemoteScreenState;
  /** Takes the keys, and brings up the keyboard of a phone. */
  typing: RefObject<HTMLTextAreaElement | null>;
  /** Without it the picture is only looked at. */
  isInUse: boolean;
  className?: string;
}

/** The picture of MetaTrader 5, which can be pressed and typed into. */
export function ScreenView({ screen, typing, isInUse, className }: Props): ReactElement {
  const { source, goOn, press, move, wheel, send, type } = screen;
  const picture = (
    <img
      src={source}
      alt={isInUse ? '' : t('The screen of MetaTrader 5')}
      draggable={false}
      className="block size-full"
      onLoad={goOn}
      onError={goOn}
    />
  );
  const size = cn('mx-auto block aspect-[5/4]', className);
  if (!isInUse) return <div className={size}>{picture}</div>;
  return (
    <>
      <button
        type="button"
        tabIndex={-1} // the keys go to the field below
        aria-label={t('The screen of MetaTrader 5')}
        className={cn(size, 'cursor-default touch-none select-none')}
        onPointerDown={(event) => {
          event.preventDefault();
          event.currentTarget.setPointerCapture(event.pointerId);
          typing.current?.focus({ preventScroll: true });
          press('down', event);
        }}
        onPointerMove={move}
        onPointerUp={(event) => press('up', event)}
        onWheel={wheel}
        onContextMenu={(event) => event.preventDefault()}
      >
        {picture}
      </button>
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
    </>
  );
}
