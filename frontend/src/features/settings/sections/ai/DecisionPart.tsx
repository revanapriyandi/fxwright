import { Brain, Clock, Hand, ListChecks, MessagesSquare } from 'lucide-react';
import type { ReactElement } from 'react';

import { PERMISSIONS } from '@/components/agent/permissions';
import { type CardChoice, Cards } from '@/components/forms/Cards';
import { DraftFields } from '@/components/forms/DraftField';
import { MISSION, THINKING } from '@/components/forms/fields/agent';
import { SECOND_OPINION } from '@/components/forms/fields/advisors';
import { t } from '@/lib/i18n';

import { FieldGroup } from '@/features/settings/FieldGroup';
import { Across, Group } from '@/features/settings/Group';
import type { SectionProps } from '@/features/settings/types';

const LEADERS: CardChoice[] = [
  {
    value: 'ai',
    title: t('The AI decides'),
    text: t('Weighs model, strategies, chart and news.'),
    Icon: Brain,
    badge: t('Recommended'),
  },
  {
    value: 'strategies',
    title: t('Fixed rules decide'),
    text: t('Strategies trade on their own.'),
    Icon: ListChecks,
  },
];

/** Who takes the decision, how far it may go, and what it takes care of. */
export function DecisionPart({ draft }: SectionProps): ReactElement {
  const isAi = draft.get('brain.leader') === 'ai';
  return (
    <>
      <Across>
        <Group
          title={t('Who decides about a trade')}
          Icon={Brain}
          hint={t(
            'Everything the program learns is evidence for one decision at the close of every bar. While no AI is connected, the fixed rules decide.',
          )}
        >
          <Cards
            label={t('Who decides about a trade')}
            items={LEADERS}
            value={String(draft.get('brain.leader'))}
            onPick={(leader) => draft.set('brain.leader', leader)}
          />
        </Group>
        <Group
          title={t('How far it may go')}
          Icon={Hand}
          hint={t(
            'The limits under Risk hold in every case. Changes of settings always wait for your click.',
          )}
        >
          <Cards
            label={t('How far it may go')}
            value={String(draft.get('agent.permission'))}
            onPick={(permission) => draft.set('agent.permission', permission)}
            items={PERMISSIONS.map(({ id, name, text, Icon }) => ({
              value: id,
              title: name,
              text,
              Icon,
            }))}
          />
        </Group>
      </Across>
      <Group title={t('Mission')} Icon={MessagesSquare}>
        <DraftFields draft={draft} fields={MISSION} />
      </Group>
      <FieldGroup
        title={t('Time to think')}
        Icon={Clock}
        draft={draft}
        fields={isAi ? THINKING : [...SECOND_OPINION, ...THINKING]}
      />
    </>
  );
}
