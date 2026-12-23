import { useMutation } from '@tanstack/react-query';
import { AppWindow, MonitorX } from 'lucide-react';
import type { ReactElement } from 'react';

import { post } from '@/api/client';
import type { Terminals } from '@/api/types';
import { ActionButton } from '@/components/ActionButton';
import { Note } from '@/components/Note';
import { Nothing } from '@/components/Nothing';
import { StatusBadge } from '@/components/StatusBadge';
import { t, tx } from '@/lib/i18n';

/** On the computer of the owner, the program opens in its own window. */
export function TerminalHere({ found }: { found: Terminals }): ReactElement {
  const open = useMutation({ mutationFn: () => post('terminal') });
  if (!found.supported) {
    return (
      <Nothing
        Icon={MonitorX}
        title={t('MetaTrader 5 can only be reached from Windows.')}
      />
    );
  }
  if (!found.terminals.length) {
    return (
      <Nothing Icon={MonitorX} title={t('MetaTrader 5 was not found')}>
        {t('Install MetaTrader 5 from the website of your broker. It then appears here.')}
      </Nothing>
    );
  }
  return (
    <div className="grid max-w-xl gap-4 p-2 text-sm">
      <ul className="grid gap-2">
        {found.terminals.map(({ path, name, server, login, running }) => (
          <li key={path} className="flex items-center gap-3 rounded-lg border p-3">
            <span className="grid min-w-0 flex-1 leading-tight">
              <b className="truncate font-medium">{name}</b>
              <small className="truncate text-xs text-muted-foreground">
                {server
                  ? t('{server}, account {login}', { server, login: login ?? '' })
                  : t('No account used yet')}
              </small>
            </span>
            <StatusBadge
              tone={running ? 'good' : 'off'}
              text={running ? t('Open') : t('Not open')}
            />
          </li>
        ))}
      </ul>
      <ActionButton
        className="justify-self-start"
        busy={open.isPending}
        onClick={() => open.mutate()}
      >
        <AppWindow /> {t('Show MetaTrader 5')}
      </ActionButton>
      {open.error && <Note tone="bad">{tx(open.error.message)}</Note>}
      <p className="text-muted-foreground">
        {t(
          'It opens in its own window on the computer that runs FXWright. A web page may not use the mouse of your computer. When FXWright runs on a server, the whole program can be used right here.',
        )}
      </p>
    </div>
  );
}
