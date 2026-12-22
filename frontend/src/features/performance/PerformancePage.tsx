import { ChartNoAxesCombined } from 'lucide-react';
import { type ReactElement, useMemo, useState } from 'react';

import { useReport, useTrades } from '@/api/queries';
import type { Trade } from '@/api/types';
import { Desk } from '@/components/desk/Desk';
import type { InsightAbout } from '@/components/ai/Insight';
import { InsightButton } from '@/components/ai/InsightButton';
import { Loaded } from '@/components/Loaded';
import { Nothing } from '@/components/Nothing';
import { Page } from '@/components/Page';
import { useStatus } from '@/components/status';
import { t } from '@/lib/i18n';

import { type Filter, ResultsContext } from './context';
import { Filters } from './Filters';
import { LAYOUT, PANELS } from './panels';

const DAY = 86_400;
const EVERYTHING: Filter = { days: 0, symbol: '', strategy: '' };

function useFiltered({ days, symbol, strategy }: Filter): Trade[] {
  const { now } = useStatus();
  const { data } = useTrades();
  // A new day matters here, a new second does not.
  const since = days ? Math.floor(now / DAY - days) * DAY : 0;
  return useMemo(
    () =>
      (data ?? []).filter(
        (trade) =>
          trade.closed >= since &&
          (!symbol || trade.symbol === symbol) &&
          (!strategy || trade.strategy === strategy),
      ),
    [data, since, symbol, strategy],
  );
}

/** Closed trades turned into figures: how well, when, with what and how evenly. */
export default function PerformancePage(): ReactElement {
  const [filter, setFilter] = useState(EVERYTHING);
  const query = useReport(filter);
  const trades = useFiltered(filter);
  const about = (): InsightAbout => {
    const { summary, strategies, markets } = query.data ?? {};
    return { topic: 'performance', facts: { filter, summary, strategies, markets } };
  };
  return (
    <Page
      title={t('Performance')}
      tools={
        <span className="flex flex-wrap items-center gap-2">
          <Filters filter={filter} onChange={setFilter} />
          <InsightButton title={t('Performance')} about={about} />
        </span>
      }
      fill
    >
      <Loaded query={query} size="h-96">
        {(report) =>
          report.summary.trades ? (
            <ResultsContext value={{ filter, setFilter, report, trades }}>
              <Desk id="performance" tabs={PANELS} layout={LAYOUT} />
            </ResultsContext>
          ) : (
            <Nothing Icon={ChartNoAxesCombined} title={t('No trades here')}>
              {t('Choose a longer period or another market.')}
            </Nothing>
          )
        }
      </Loaded>
    </Page>
  );
}
