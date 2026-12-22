import { FlaskConical, GraduationCap, ListChecks } from 'lucide-react';
import type { ReactElement } from 'react';

import { EVIDENCE, LEARNING } from '@/components/forms/fields/learning';
import { StrategyChecks } from '@/components/forms/markets/StrategyChecks';
import { t } from '@/lib/i18n';

import { FieldGroup } from '@/features/settings/FieldGroup';
import { Group } from '@/features/settings/Group';
import type { SectionProps } from '@/features/settings/types';
import { useStrategyAdvice } from '@/features/settings/useStrategyAdvice';

/** The strategies of all markets at once. Each market can differ under Markets. */
function EverywhereAtOnce({ draft, settings }: SectionProps): ReactElement {
  const { markets } = draft.values;
  const inAll = settings.strategies.filter((name) =>
    markets.every(({ strategies }) => strategies.includes(name)),
  );
  return (
    <Group
      title={t('Strategies as evidence')}
      Icon={ListChecks}
      hint={t(
        'What the AI sees from each strategy, for every market at once. When the fixed rules decide, these strategies trade.',
      )}
    >
      <StrategyChecks
        all={settings.strategies}
        chosen={inAll}
        advice={useStrategyAdvice()}
        onChange={(strategies) =>
          draft.set(
            'markets',
            markets.map((market) => ({ ...market, strategies })),
          )
        }
      />
    </Group>
  );
}

/** The strategies and the model that is trained on your own prices. */
export const ModelPart = ({ draft, settings }: SectionProps): ReactElement => (
  <>
    <EverywhereAtOnce draft={draft} settings={settings} />
    <FieldGroup
      title={t('Own AI model')}
      Icon={GraduationCap}
      hint={t(
        'Trained on this computer, with the prices of your broker, again and again.',
      )}
      draft={draft}
      fields={LEARNING}
    />
    <FieldGroup
      title={t('Demands on a strategy')}
      Icon={FlaskConical}
      hint={t(
        'A strategy that meets all of them counts as proven for the AI. When the fixed rules decide, only proven ones trade with real money. Lowering them lets luck pass as skill.',
      )}
      draft={draft}
      fields={EVIDENCE}
    />
  </>
);
