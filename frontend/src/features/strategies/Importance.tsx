import { FlaskConical } from 'lucide-react';
import type { ReactElement } from 'react';

import { ShareBars } from '@/components/charts/ShareBars';
import { Scroll } from '@/components/desk/Scroll';
import { Nothing } from '@/components/Nothing';
import { featureName } from '@/lib/features';
import { formatPercent } from '@/lib/format';
import { t } from '@/lib/i18n';

import { useMarketModels } from './context';

const SHOWN = 14;

/** The share each input had in the decisions of the current AI model. */
export function Importance(): ReactElement {
  const model = useMarketModels().find(
    ({ importance }) => Object.keys(importance).length > 0,
  );
  if (!model) {
    return <Nothing Icon={FlaskConical} title={t('No AI model for this market yet')} />;
  }
  const top = Object.entries(model.importance)
    .toSorted(([, a], [, b]) => b - a)
    .slice(0, SHOWN);
  return (
    <Scroll>
      <ShareBars
        items={top.map(([id, value]) => ({
          name: featureName(id),
          value,
          text: formatPercent(value * 100, 0),
        }))}
      />
    </Scroll>
  );
}
