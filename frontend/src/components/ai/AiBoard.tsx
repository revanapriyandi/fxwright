import { type ReactElement, useState } from 'react';

import type { AiConnection, AiHealth, AiProvider, Settings } from '@/api/types';
import type { Draft } from '@/components/forms/useDraft';
import { t } from '@/lib/i18n';
import { cn } from '@/lib/utils';

import { AiLogo } from './AiLogo';
import { ConnectionPanel } from './ConnectionPanel';
import { accountsOf, idOf, isReady, nameOf, useConnections } from './connections';
import { ProviderGrid } from './ProviderGrid';
import { ReserveOffer } from './ReserveOffer';

interface LineProps {
  connection: AiConnection;
  provider: AiProvider;
  rank: number;
  isActive: boolean;
  isDone: boolean;
  onPick: () => void;
}

const Line = (props: LineProps): ReactElement => {
  const { connection, provider, rank, isActive, isDone, onPick } = props;
  return (
    <li>
      <button
        type="button"
        aria-current={isActive}
        onClick={onPick}
        className={cn(
          'flex w-full items-center gap-3 rounded-lg border border-transparent p-2 text-left outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring',
          isActive && 'border-primary bg-primary/10 hover:bg-primary/10',
          !connection.enabled && 'opacity-60',
        )}
      >
        <span className="w-4 text-center text-xs font-semibold text-muted-foreground tabular-nums">
          {rank}
        </span>
        <AiLogo id={provider.id} className="size-5 shrink-0" />
        <span className="grid min-w-0 flex-1 leading-tight">
          <b className="truncate text-sm font-medium">{nameOf(provider)}</b>
          <small className="truncate text-xs text-muted-foreground">
            {connection.model || t('Choose a model')}
          </small>
        </span>
        <span
          role="img"
          aria-label={isDone ? t('Connected') : t('Not connected')}
          className={cn(
            'size-2 shrink-0 rounded-full',
            isDone ? 'bg-primary' : 'border border-muted-foreground',
          )}
        />
      </button>
    </li>
  );
};

interface Props {
  draft: Draft;
  settings: Settings;
  health?: Partial<Record<string, AiHealth>>;
}

/** The AIs on the left, in the order of trust, and the one that is picked on the right. */
export function AiBoard({ draft, settings, health }: Props): ReactElement {
  const list = useConnections(draft, settings);
  const { connections } = list;
  const [picked, setPicked] = useState(0);
  const active = Math.min(picked, connections.length - 1);
  const add = (provider: AiProvider): void => {
    list.add(provider);
    setPicked(connections.length);
  };
  if (active < 0) return <ProviderGrid all={settings.ai} onPick={add} />;
  const one = connections[active];
  const provider = list.providerOf(one.provider);
  return (
    <div className="grid gap-4">
      <ReserveOffer connections={connections} all={settings.ai} onAdd={add} />
      <div className="grid items-start gap-4 lg:grid-cols-[17rem_minmax(0,1fr)] lg:grid-rows-[auto_1fr]">
        <ol aria-label={t('Connected AIs')} className="grid gap-1">
          {connections.map((connection, i) => {
            const its = list.providerOf(connection.provider);
            return (
              <Line
                key={`${connection.provider}-${connection.account}-${i}`}
                connection={connection}
                provider={its}
                rank={i + 1}
                isActive={i === active}
                isDone={isReady(connection, its, draft) && Boolean(connection.model)}
                onPick={() => setPicked(i)}
              />
            );
          })}
        </ol>
        <div className="min-w-0 lg:col-start-2 lg:row-span-2 lg:row-start-1">
          <ConnectionPanel
            // Another account asks for a sign-in of its own; another model does not.
            key={`${one.provider}-${one.account}-${active}`}
            draft={draft}
            provider={provider}
            connection={one}
            accounts={accountsOf(provider, connections)}
            isFirst={active === 0}
            isLast={active === connections.length - 1}
            health={health?.[idOf(one)]}
            onChange={(update) => list.change(active, update)}
            onMove={(step) => {
              list.move(active, step);
              setPicked(active + step);
            }}
            onRemove={() => {
              list.remove(active);
              setPicked(Math.max(active - 1, 0));
            }}
          />
        </div>
        <div className="grid min-w-0 gap-2 border-t pt-3">
          <h2 className="px-2 text-sm font-medium text-muted-foreground">
            {t('Add another one')}
          </h2>
          <ProviderGrid all={settings.ai} onPick={add} isSmall />
        </div>
      </div>
    </div>
  );
}
