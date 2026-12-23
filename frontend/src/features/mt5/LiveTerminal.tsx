import { Expand, Eye, Keyboard, MousePointerClick } from 'lucide-react';
import { type ReactElement, useRef, useState } from 'react';

import { ScreenView } from '@/components/mt5/ScreenView';
import { useRemoteScreen } from '@/components/mt5/useRemoteScreen';
import { Note } from '@/components/Note';
import { Button } from '@/components/ui/button';
import { t, tx } from '@/lib/i18n';

/** Browsers keep these keys for themselves, so they get buttons. */
const SHORTCUTS: [text: string, key: object][] = [
  [t('New order'), { key: 'F9' }],
  [t('Market Watch'), { key: 'm', ctrl: true }],
  [t('Navigator'), { key: 'n', ctrl: true }],
  [t('Toolbox'), { key: 't', ctrl: true }],
];

/** MetaTrader 5 on the server. Looking comes first, because SELL and BUY are one press away. */
export function LiveTerminal(): ReactElement {
  const [isInUse, setInUse] = useState(false);
  const screen = useRemoteScreen(true, isInUse);
  const typing = useRef<HTMLTextAreaElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const Icon = isInUse ? Eye : MousePointerClick;
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <Button
          size="sm"
          variant={isInUse ? 'outline' : 'default'}
          aria-pressed={isInUse}
          onClick={() => setInUse(!isInUse)}
        >
          <Icon /> {isInUse ? t('Only look') : t('Take control')}
        </Button>
        {isInUse &&
          SHORTCUTS.map(([text, key]) => (
            <Button
              key={text}
              size="sm"
              variant="outline"
              onClick={() => screen.send({ kind: 'key', ...key })}
            >
              {text}
            </Button>
          ))}
        {isInUse && (
          <Button
            size="sm"
            variant="outline"
            className="sm:hidden"
            onClick={() => typing.current?.focus()}
          >
            <Keyboard /> {t('Keyboard')}
          </Button>
        )}
        <Button
          size="sm"
          variant="outline"
          className="ml-auto"
          onClick={() => void frame.current?.requestFullscreen()}
        >
          <Expand /> {t('Full screen')}
        </Button>
      </div>
      {screen.error && <Note tone="bad">{tx(screen.error)}</Note>}
      <p className="text-xs text-muted-foreground">
        {isInUse
          ? t(
              'Every press counts as in the program itself, SELL and BUY included. The agents notice what you trade by hand and count it in all limits.',
            )
          : t('You only look now, so nothing can be pressed by accident.')}
      </p>
      <div
        ref={frame}
        className="relative grid min-h-0 flex-1 place-items-center overflow-auto rounded-lg border bg-black focus-within:ring-2 focus-within:ring-ring"
      >
        <ScreenView
          screen={screen}
          typing={typing}
          isInUse={isInUse}
          className="w-full max-w-[calc((100dvh-11rem)*1.25)] max-sm:min-w-2xl [:fullscreen>&]:max-w-[125dvh]"
        />
      </div>
    </div>
  );
}
