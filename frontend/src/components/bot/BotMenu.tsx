import { ChevronDown, OctagonX, Play, Power, ShieldCheck } from 'lucide-react';
import type { ReactElement } from 'react';

import type { Status } from '@/api/types';
import { useStatus } from '@/components/status';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { t } from '@/lib/i18n';
import { cn } from '@/lib/utils';

import { headline } from './headline';
import { Ping } from './Ping';
import { isGettingReady } from './startup';
import { useControls } from './useControls';

const LIGHT = { awake: 'bg-up', asleep: 'bg-muted-foreground', halted: 'bg-down' };

function shortState(status: Status): string {
  const { bot, halted } = status;
  if (isGettingReady(status)) return t('Starting');
  if (bot.stopping) return t('Stopping');
  if (halted) return t('Halted');
  return bot.running ? t('Running') : t('Off');
}

/** The state of the bot, and its switches, on every page. */
export function BotMenu(): ReactElement {
  const status = useStatus();
  const { state, title } = headline(status);
  const { start, stop, halt, resume } = useControls(status);
  const { bot, halted } = status;
  const isChanging = bot.starting || bot.stopping;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm">
          <span className="relative flex size-2" aria-hidden>
            <span className={cn('size-2 rounded-full', LIGHT[state])} />
          </span>
          {shortState(status)}
          {!isGettingReady(status) && <Ping />}
          <ChevronDown aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        <DropdownMenuLabel>{title}</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {halted && (
          <DropdownMenuItem onSelect={() => void resume()}>
            <ShieldCheck /> {t('Allow trading again')}
          </DropdownMenuItem>
        )}
        {bot.running ? (
          <DropdownMenuItem disabled={isChanging} onSelect={() => void stop()}>
            <Power /> {t('Stop the AI')}
          </DropdownMenuItem>
        ) : (
          <DropdownMenuItem disabled={isChanging} onSelect={start}>
            <Play /> {t('Start the AI')}
          </DropdownMenuItem>
        )}
        {!halted && (
          <DropdownMenuItem variant="destructive" onSelect={() => void halt()}>
            <OctagonX /> {t('Close all and halt')}
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
