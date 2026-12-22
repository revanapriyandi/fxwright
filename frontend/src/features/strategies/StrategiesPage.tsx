import { FlaskConical } from 'lucide-react';
import { type ReactElement, useState } from 'react';

import { useModels } from '@/api/queries';
import type { Model } from '@/api/types';
import { Desk } from '@/components/desk/Desk';
import { column, type DeskNode, type DeskTab, row, tabs } from '@/components/desk/types';
import type { InsightAbout } from '@/components/ai/Insight';
import { InsightButton } from '@/components/ai/InsightButton';
import { Loaded } from '@/components/Loaded';
import { Choice } from '@/components/Choice';
import { Nothing } from '@/components/Nothing';
import { ExperiencePanel } from '@/components/panels/ExperiencePanel';
import { Page } from '@/components/Page';
import { useStatus } from '@/components/status';
import { t } from '@/lib/i18n';

import { ModelsContext } from './context';
import { EvidenceTable } from './EvidenceTable';
import { Importance } from './Importance';
import { Learning } from './Learning';
import { UnseenResults } from './UnseenResults';

const PANELS: DeskTab[] = [
  { id: 'evidence', title: t('Evidence'), View: EvidenceTable },
  {
    id: 'unseen',
    title: t('Result on unseen data'),
    View: UnseenResults,
    height: 'h-80',
  },
  { id: 'inputs', title: t('What the AI looks at'), View: Importance },
  { id: 'experience', title: t('Experience'), View: ExperiencePanel },
];

const LAYOUT: DeskNode = column([
  tabs(['evidence'], { size: 36 }),
  row([tabs(['unseen'], { size: 70 }), tabs(['inputs', 'experience'])]),
]);

function verdict(models: Model[]): string {
  const passed = models.filter((model) => model.qualified).length;
  return t('{n} of {all} proven', { n: passed, all: models.length });
}

const aboutAll = (models: Model[] = []): InsightAbout => ({
  topic: 'strategies',
  facts: models.map(({ symbol, strategy, qualified, gate }) => ({
    symbol,
    strategy,
    qualified,
    gate,
  })),
});
/** The evidence: what each strategy did on data it had never seen. */
export default function StrategiesPage(): ReactElement {
  const { markets, learned } = useStatus();
  const [symbol, setSymbol] = useState(markets[0].symbol);
  const models = useModels(learned);
  return (
    <Page
      title={t('Strategies')}
      tools={
        <span className="flex flex-wrap items-center gap-2">
          <Learning />
          <InsightButton title={t('Strategies')} about={() => aboutAll(models.data)} />
        </span>
      }
      fill
    >
      <Loaded query={models} size="h-96">
        {(all) => {
          const mine = all.filter((model) => model.symbol === symbol);
          return (
            <>
              <div className="flex flex-wrap items-center gap-x-4 px-1">
                <Choice
                  label={t('Markets')}
                  options={markets.map(({ symbol: name }) => [name, name] as const)}
                  value={symbol}
                  onPick={setSymbol}
                />
                {mine.length > 0 && (
                  <p className="text-xs text-muted-foreground">{verdict(mine)}</p>
                )}
              </div>
              {mine.length ? (
                <ModelsContext value={mine}>
                  <Desk id="strategies-2" tabs={PANELS} layout={LAYOUT} />
                </ModelsContext>
              ) : (
                <Nothing Icon={FlaskConical} title={t('Nothing learned yet')}>
                  {t(
                    'Start the AI. It downloads years of prices and tests every strategy, usually within a few minutes.',
                  )}
                </Nothing>
              )}
            </>
          );
        }}
      </Loaded>
    </Page>
  );
}
