import { LayoutGrid, Link2 } from 'lucide-react';
import type { ReactElement } from 'react';

import { ConnectionCard } from '@/components/ai/ConnectionCard';
import { accountsOf, isReady, useConnections } from '@/components/ai/connections';
import { ProviderGrid } from '@/components/ai/ProviderGrid';
import { t } from '@/lib/i18n';

import { Block } from '../Block';
import type { Setup } from '../types';

export function AiStep({ setup }: { setup: Setup }): ReactElement {
  const { draft, settings } = setup;
  const list = useConnections(draft, settings);
  const { connections } = list;
  return (
    <>
      {connections.length > 0 && (
        <Block Icon={Link2} title={t('Connected AIs')}>
          <ol className="grid gap-2">
            {connections.map((one, i) => {
              const provider = list.providerOf(one.provider);
              return (
                <ConnectionCard
                  key={`${one.provider}-${one.account}-${i}`}
                  draft={draft}
                  provider={provider}
                  connection={one}
                  accounts={accountsOf(provider, connections)}
                  rank={i + 1}
                  isLast={i === connections.length - 1}
                  health={undefined}
                  onChange={(update) => list.change(i, update)}
                  onMove={(step) => list.move(i, step)}
                  onRemove={() => list.remove(i)}
                />
              );
            })}
          </ol>
        </Block>
      )}
      <Block
        Icon={LayoutGrid}
        title={connections.length ? t('Add another one') : t('Choose an AI')}
      >
        <ProviderGrid all={settings.ai} onPick={list.add} />
      </Block>
      {!connections.length && (
        <p className="text-sm text-muted-foreground">
          {t('Without an AI, fixed strategies decide.')}
        </p>
      )}
    </>
  );
}

export function aiProblem({ draft, settings }: Setup): string | null {
  const { connections } = draft.values.ai as ReturnType<typeof useConnections>;
  const isOpen = connections.some((one) => {
    const provider = settings.ai.find(({ id }) => id === one.provider);
    return !one.model || !provider || !isReady(one, provider, draft);
  });
  return isOpen ? t('One AI is not finished yet. Complete it, or remove it.') : null;
}
