import type { ReactElement } from 'react';

import type { AiConnection, AiProvider } from '@/api/types';
import { Note } from '@/components/Note';
import { Button } from '@/components/ui/button';
import { t } from '@/lib/i18n';

import { nameOf } from './connections';

interface Props {
  connections: AiConnection[];
  all: AiProvider[];
  onAdd: (provider: AiProvider) => void;
}

/** With a single AI nobody steps in, although another one may be signed in here already. */
export function ReserveOffer({ connections, all, onAdd }: Props): ReactElement | null {
  const [only, second] = connections;
  const spare = all.find(
    ({ id, accounts }) => accounts.length > 0 && id !== only?.provider,
  );
  const mine = all.find(({ id }) => id === only?.provider);
  if (second || !spare || !mine) return null;
  return (
    <Note tone="warn">
      <span>{t('When {name} runs out, nobody takes over.', { name: nameOf(mine) })}</span>
      <Button
        size="sm"
        variant="outline"
        className="justify-self-start"
        onClick={() => onAdd(spare)}
      >
        {t('Use {name} as a reserve', { name: nameOf(spare) })}
      </Button>
    </Note>
  );
}
