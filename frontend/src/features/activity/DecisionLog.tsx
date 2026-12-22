import { Filter } from 'lucide-react';
import { type ReactElement, useState } from 'react';

import { useDecisions } from '@/api/queries';
import { DecisionTable } from '@/components/DecisionTable';
import { PanelBar, PanelBody } from '@/components/desk/PanelBar';
import { Select } from '@/components/forms/Select';
import { Loaded } from '@/components/Loaded';
import { useStatus } from '@/components/status';
import { Button } from '@/components/ui/button';
import { t } from '@/lib/i18n';
import { OUTCOMES } from '@/lib/outcomes';

const FIRST = 100;
const MORE = 200;
const MOST = 1000;
type Option = [string, string];

const OUTCOME_OPTIONS: Option[] = [
  ['', t('All decisions')],
  ...['opened', 'no trade', 'blocked'].map((id): Option => [id, OUTCOMES[id]?.[1] ?? id]),
];

/** Why the bot did or did not trade, for every bar that closed. */
export function DecisionLog(): ReactElement {
  const { markets } = useStatus();
  const [filter, setFilter] = useState({ symbol: '', outcome: '', limit: FIRST });
  const decisions = useDecisions(filter);
  const symbols = markets.map(({ symbol }): Option => [symbol, symbol]);
  const hasMore = decisions.data?.length === filter.limit && filter.limit < MOST;
  return (
    <PanelBody
      bar={
        <PanelBar>
          <div className="w-36">
            <Select
              size="sm"
              aria-label={t('Market')}
              options={[['', t('All markets')], ...symbols]}
              value={filter.symbol}
              onPick={(symbol) => setFilter({ ...filter, symbol, limit: FIRST })}
            />
          </div>
          <div className="w-44">
            <Select
              size="sm"
              aria-label={t('Outcome')}
              options={OUTCOME_OPTIONS}
              value={filter.outcome}
              onPick={(outcome) => setFilter({ ...filter, outcome, limit: FIRST })}
            />
          </div>
          {hasMore && (
            <Button
              variant="ghost"
              size="sm"
              className="ml-auto"
              onClick={() => setFilter({ ...filter, limit: filter.limit + MORE })}
            >
              {t('Show older')}
            </Button>
          )}
        </PanelBar>
      }
    >
      <Loaded query={decisions}>
        {(items) => (
          <DecisionTable
            items={items}
            menu={({ symbol }) => [
              {
                text: t('Show only {name}', { name: symbol }),
                Icon: Filter,
                run: () => setFilter({ ...filter, symbol, limit: FIRST }),
              },
            ]}
          />
        )}
      </Loaded>
    </PanelBody>
  );
}
