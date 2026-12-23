import { useMutation, useQueryClient } from '@tanstack/react-query';
import { PlugZap } from 'lucide-react';
import { type ReactElement, useEffect, useState } from 'react';

import { checkConnection } from '@/api/ai';
import { useAiBudgets } from '@/api/lab';
import type { AiConnection, AiHealth, AiProvider } from '@/api/types';
import { ActionButton } from '@/components/ActionButton';
import type { Draft } from '@/components/forms/useDraft';
import { Note } from '@/components/Note';
import { t, tx } from '@/lib/i18n';

import { Access } from './Access';
import { ConnectionActions } from './ConnectionActions';
import { ConnectionState } from './ConnectionState';
import { idOf, isReady, nameOf } from './connections';
import { LimitBars } from './LimitBars';
import { ModelPicker } from './ModelPicker';
import { MoreSettings } from './MoreSettings';
import { Wire } from './Wire';

export interface ConnectionProps {
  draft: Draft;
  provider: AiProvider;
  connection: AiConnection;
  accounts: number[];
  onChange: (update: Partial<AiConnection>) => void;
}

export interface PanelProps extends ConnectionProps {
  isFirst: boolean;
  isLast: boolean;
  health: AiHealth | undefined;
  onMove: (step: 1 | -1) => void;
  onRemove: () => void;
}

function Test({ draft, connection }: ConnectionProps): ReactElement {
  const queries = useQueryClient();
  const test = useMutation({
    mutationFn: () => checkConnection(connection, draft.secrets),
    onSettled: () => queries.invalidateQueries({ queryKey: ['ai-health'] }),
  });
  return (
    <>
      <ActionButton variant="outline" busy={test.isPending} onClick={() => test.mutate()}>
        <PlugZap /> {t('Test')}
      </ActionButton>
      {(test.data || test.error) && (
        <div className="w-full">
          <Note tone={test.data?.ok ? 'good' : 'bad'}>
            {test.data ? tx(test.data.text) : test.error?.message}
          </Note>
        </div>
      )}
    </>
  );
}

/** Everything about one AI: how it is connected, and which of its models works. */
export function ConnectionPanel(props: PanelProps): ReactElement {
  const { draft, provider, connection, health, onChange } = props;
  const [busy, setBusy] = useState(false);
  const { model, account } = connection;
  const ready = isReady(connection, provider, draft);
  const name = nameOf(provider);
  const suggested = provider.first;
  const budget = useAiBudgets().data?.connections.find(
    (one) => one.id === idOf(connection),
  );
  useEffect(() => {
    // Signing in reveals the models of the account, so the usual one can be filled in.
    if (ready && !model && suggested) onChange({ model: suggested });
  }, [ready, model, suggested, onChange]);
  return (
    <section
      aria-label={name}
      className="grid min-w-0 content-start rounded-xl border bg-card"
    >
      <header className="flex flex-wrap items-center gap-x-4 gap-y-3 border-b p-4 sm:px-5">
        <Wire id={provider.id} state={ready ? 'closed' : busy ? 'joining' : 'open'} />
        <div className="grid min-w-0 flex-1 basis-40 justify-items-start gap-1">
          <h2 className="truncate text-base font-semibold">
            {name}
            {account > 1 && ` ${t('account {n}', { n: account })}`}
          </h2>
          <ConnectionState isReady={ready} hasModel={Boolean(model)} health={health} />
        </div>
        <ConnectionActions {...props} name={name} />
      </header>
      <div className="grid gap-5 p-4 sm:px-5">
        {ready && budget && <LimitBars budget={budget} />}
        <Access {...props} onBusy={setBusy} />
        <div className="flex flex-wrap items-end gap-2 border-t pt-4">
          <div className="grid min-w-56 flex-1 gap-1.5 sm:max-w-md">
            <span className="text-sm font-medium">{t('Model')}</span>
            <ModelPicker {...props} />
          </div>
          {ready && <Test {...props} />}
        </div>
        <MoreSettings {...props} />
      </div>
    </section>
  );
}
