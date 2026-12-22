import { useMutation } from '@tanstack/react-query';
import { PlugZap } from 'lucide-react';
import type { ReactElement } from 'react';

import { post } from '@/api/client';
import { AiLogo } from '@/components/ai/AiLogo';
import { ActionButton } from '@/components/ActionButton';
import { DraftField, DraftFields } from '@/components/forms/DraftField';
import { JEV, JEV_KEYS, JEV_LIMITS } from '@/components/forms/fields/jev';
import type { Draft } from '@/components/forms/useDraft';
import { Note } from '@/components/Note';
import { t, tx } from '@/lib/i18n';

import { Group } from './Group';

interface Answer {
  ok: boolean;
  text: string;
}

/** Asks one real question, which costs far less than a cent. */
function Test({ draft }: { draft: Draft }): ReactElement {
  const test = useMutation({
    mutationFn: () =>
      post<Answer>('jev', { config: draft.values, secrets: draft.secrets }),
  });
  return (
    <div className="grid gap-2">
      <ActionButton
        variant="outline"
        size="sm"
        className="justify-self-start"
        busy={test.isPending}
        onClick={() => test.mutate()}
      >
        <PlugZap /> {t('Test the connection')}
      </ActionButton>
      {test.data && (
        <Note tone={test.data.ok ? 'good' : 'bad'}>{tx(test.data.text)}</Note>
      )}
      {test.error && <Note tone="bad">{test.error.message}</Note>}
    </div>
  );
}

/** The fast decision model: access, and how much weight its doubts have. */
export const JevAccess = ({ draft }: { draft: Draft }): ReactElement => (
  <Group
    title={t('Fast decision AI (Jev)')}
    logo={<AiLogo id="typesafe" className="size-4.5" />}
    hint={t(
      'Answers in under a second, for a tiny fraction of a cent. Independent tests found that it reads text well but does not foresee prices, so it checks trades instead of choosing them.',
    )}
  >
    <DraftFields draft={draft} fields={JEV} />
    <DraftField draft={draft} field={JEV_KEYS[String(draft.get('brain.jev.route'))]} />
    <Test draft={draft} />
    <DraftFields draft={draft} fields={JEV_LIMITS} />
  </Group>
);
