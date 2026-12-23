import type { ReactElement } from 'react';

import type { AiConnection, Settings } from '@/api/types';
import type { Member } from '@/api/types/team';
import { idOf } from '@/components/ai/connections';
import { Choice } from '@/components/Choice';
import { FieldLayout } from '@/components/forms/FieldLayout';
import { Select } from '@/components/forms/Select';
import { Switch } from '@/components/forms/Switch';
import { TextInput } from '@/components/forms/TextInput';
import { agentName } from '@/components/team/look';
import { Textarea } from '@/components/ui/textarea';
import { t } from '@/lib/i18n';

import { LookPicker } from './LookPicker';
import { Picks } from './Picks';

const SOURCES: [string, string][] = [
  ['model', t('Trained model')],
  ['strategies', t('Strategies')],
  ['chart', t('Chart')],
  ['news', t('News')],
  ['events', t('Event plans')],
  ['account', t('Account')],
  ['lessons', t('Lessons')],
];

const SAY: [Member['say'], string][] = [
  ['shadow', t('Only watch')],
  ['earned', t('Once proven')],
  ['now', t('At once')],
];

interface Props {
  draft: Member;
  settings: Settings;
  change: (update: Partial<Member>) => void;
}

/** Name, model and instructions: who the agent is. */
function Character({ draft, settings, change }: Props): ReactElement {
  const { connections } = settings.values.ai as { connections: AiConnection[] };
  return (
    <>
      <LookPicker
        role={draft.role}
        look={draft.look}
        onPick={(look) => change({ look })}
      />
      <FieldLayout path="team.name" label={t('Name')}>
        {(control) => (
          <TextInput
            value={agentName(draft.name)}
            maxLength={60}
            onChange={(event) => change({ name: event.target.value })}
            {...control}
          />
        )}
      </FieldLayout>
      <FieldLayout path="ai.model" label={t('AI model')}>
        {(control) => (
          <Select
            options={[
              ['', t('The usual order')],
              ...connections.map((one): [string, string] => [idOf(one), one.model]),
            ]}
            value={draft.connection}
            onPick={(connection) => change({ connection })}
            {...control}
          />
        )}
      </FieldLayout>
      <FieldLayout
        path="agent.mission"
        label={t('Instructions')}
        help={t('What it should look at, in your own words. It keeps its basic rules.')}
      >
        {({ id }) => (
          <Textarea
            id={id}
            rows={4}
            maxLength={2000}
            value={draft.instructions}
            onChange={(event) => change({ instructions: event.target.value })}
          />
        )}
      </FieldLayout>
    </>
  );
}

/** What it sees, where it works and how far it counts. */
function Reach({ draft, settings, change }: Props): ReactElement {
  const markets = settings.values.markets.map(({ symbol }): [string, string] => [
    symbol,
    symbol,
  ]);
  return (
    <>
      {draft.role !== 'research' && (
        <Picks
          label={t('Sees')}
          options={SOURCES}
          picked={draft.sources}
          onPick={(sources) => change({ sources })}
        />
      )}
      <Picks
        label={t('Markets')}
        options={markets}
        picked={draft.markets}
        onPick={(names) => change({ markets: names })}
      />
      {draft.role === 'second' && (
        <div className="grid gap-1.5">
          <span className="text-sm font-medium">{t('When it counts')}</span>
          <Choice
            label={t('When it counts')}
            options={SAY}
            value={draft.say}
            onPick={(say) => change({ say })}
          />
        </div>
      )}
      <Switch
        label={t('Switched on')}
        on={draft.enabled}
        onChange={(enabled) => change({ enabled })}
      />
    </>
  );
}

/** Everything the owner can decide about one agent. */
export const MemberFields = (props: Props): ReactElement => (
  <>
    <Character {...props} />
    <Reach {...props} />
  </>
);
