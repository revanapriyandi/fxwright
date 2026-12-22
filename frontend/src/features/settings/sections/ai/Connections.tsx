import { Brain, Link2, MessagesSquare, Newspaper } from 'lucide-react';
import type { ReactElement } from 'react';

import { useAiHealth } from '@/api/ai';
import { AddConnection } from '@/components/ai/AddConnection';
import { ConnectionCard } from '@/components/ai/ConnectionCard';
import { accountsOf, idOf, useConnections } from '@/components/ai/connections';
import { Nothing } from '@/components/Nothing';
import { t } from '@/lib/i18n';

import { Across, Group } from '@/features/settings/Group';
import type { SectionProps } from '@/features/settings/types';

const ORDER = [
  { Icon: Brain, text: t('Decisions') },
  { Icon: MessagesSquare, text: t('Conversation') },
  { Icon: Newspaper, text: t('Summaries') },
];

/** What comes first when the limits get short. */
const Priorities = (): ReactElement => (
  <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
    {t('What matters most is served first:')}
    {ORDER.map(({ Icon, text }, i) => (
      <span key={text} className="flex items-center gap-1.5">
        <b className="text-foreground">{i + 1}</b>
        <Icon aria-hidden className="size-3.5" /> {text}
      </span>
    ))}
  </p>
);

/** Every AI the program may use, in the order of trust. */
export function Connections({ draft, settings }: SectionProps): ReactElement {
  const list = useConnections(draft, settings);
  const { connections } = list;
  const { data: health } = useAiHealth();
  return (
    <Across>
      <Group
        title={t('Connected AIs')}
        Icon={Link2}
        hint={t(
          'Used from the top. When one runs into its limit or does not answer, the next one takes over by itself, even in the middle of a conversation, and the first returns when its limit is over.',
        )}
        action={<AddConnection all={settings.ai} onAdd={list.add} />}
      >
        {connections.length ? (
          <ol className="grid gap-2">
            {connections.map((one, i) => {
              const provider = list.providerOf(one.provider);
              return (
                <ConnectionCard
                  // A new model must not close the card it was chosen in.
                  key={`${one.provider}-${one.account}-${i}`}
                  draft={draft}
                  provider={provider}
                  connection={one}
                  accounts={accountsOf(provider, connections)}
                  rank={i + 1}
                  isLast={i === connections.length - 1}
                  health={health?.[idOf(one)]}
                  onChange={(update) => list.change(i, update)}
                  onMove={(step) => list.move(i, step)}
                  onRemove={() => list.remove(i)}
                />
              );
            })}
          </ol>
        ) : (
          <Nothing Icon={Link2} title={t('No AI yet')}>
            {t(
              'Add the first one. Two or more keep everything running when a limit is reached.',
            )}
          </Nothing>
        )}
        <Priorities />
      </Group>
    </Across>
  );
}
