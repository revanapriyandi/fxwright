import { MonitorCog } from 'lucide-react';
import { type ReactElement, useId } from 'react';

import type { Terminal } from '@/api/types';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { t } from '@/lib/i18n';
import { cn } from '@/lib/utils';

interface Props {
  terminals: Terminal[];
  chosen: Terminal;
  onPick: (terminal: Terminal) => void;
}

function describe({ server, login }: Terminal): string {
  if (!server) return t('No account used yet');
  return login ? t('{server}, account {login}', { server, login }) : server;
}

/** The terminals on this computer. The account is the one that was open last. */
export function TerminalChoice({ terminals, chosen, onPick }: Props): ReactElement {
  const id = useId();
  return (
    <RadioGroup
      aria-label={t('MetaTrader 5 on this computer')}
      value={chosen.path}
      onValueChange={(path) => {
        const next = terminals.find((terminal) => terminal.path === path);
        if (next) onPick(next);
      }}
      className="grid gap-2"
    >
      {terminals.map((terminal) => (
        <label
          key={terminal.path}
          htmlFor={`${id}-${terminal.path}`}
          className={cn(
            'flex cursor-pointer items-center gap-3 rounded-lg border p-3 has-focus-visible:ring-2 has-focus-visible:ring-ring',
            terminal === chosen && 'border-primary bg-primary/8',
          )}
        >
          <MonitorCog aria-hidden className="size-6 shrink-0 text-primary" />
          <span className="grid min-w-0 flex-1">
            <b className="font-medium">{terminal.name}</b>
            <small className="truncate text-xs text-muted-foreground">
              {describe(terminal)}
            </small>
          </span>
          <small
            className={cn('text-xs text-muted-foreground', terminal.running && 'text-up')}
          >
            {terminal.running ? t('Open') : t('Not open')}
          </small>
          <RadioGroupItem
            id={`${id}-${terminal.path}`}
            value={terminal.path}
            className={cn(terminals.length === 1 && 'sr-only')}
          />
        </label>
      ))}
    </RadioGroup>
  );
}
