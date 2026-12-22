import { BookOpenText, CandlestickChart, Pencil, ListChecks } from 'lucide-react';
import type { ReactElement } from 'react';

import type { PlannedMarket, TradingPlan } from '@/api/types';
import { Cards } from '@/components/forms/Cards';
import { MarketsEditor } from '@/components/forms/markets/MarketsEditor';
import { HelpTip } from '@/components/HelpTip';
import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { formatPercent } from '@/lib/format';
import { t } from '@/lib/i18n';
import { PRACTICE_SYMBOLS, profileLabel, strategyLabel, TIMEFRAMES } from '@/lib/names';
import { PROFILE_ICONS } from '@/components/risk/profiles';

import { Block } from '../Block';
import { Fold } from '../Fold';
import type { Setup } from '../types';

const lengthOf = (code: string): string =>
  TIMEFRAMES.find(([key]) => key === code)?.[1] ?? code;

const Market = ({ market }: { market: PlannedMarket }): ReactElement => {
  const { symbol, timeframe, reason, rated } = market;
  return (
    <li className="grid content-start gap-2 rounded-lg border bg-card p-4">
      <span className="flex items-baseline justify-between gap-3">
        <b className="text-base font-semibold">{symbol}</b>
        <span className="text-xs text-muted-foreground">
          {t('Bars of {length}', { length: lengthOf(timeframe) })}
        </span>
      </span>
      <span className="text-xs text-muted-foreground">
        {t('Spread costs {share} of the stop', {
          share: formatPercent(rated.spread_pct_of_stop ?? 0),
        })}
      </span>
      {reason && <p className="text-sm">{reason}</p>}
    </li>
  );
};

/** Everything the plan contains can be changed by hand, in the same place. */
function ByHand({ setup }: { setup: Setup }): ReactElement {
  const { draft, settings, practice, probe } = setup;
  const risk = draft.values.risk as Record<string, number>;
  const profiles = Object.entries(settings.profiles);
  const chosen = profiles.find(([, values]) =>
    Object.entries(values).every(([key, value]) => risk[key] === value),
  );
  return (
    <Fold Icon={Pencil} title={t('Change it by hand')}>
      <Cards
        label={t('Risk')}
        items={profiles.map(([value]) => {
          const { name, text } = profileLabel(value);
          return { value, title: name, text, Icon: PROFILE_ICONS[value] };
        })}
        value={chosen?.[0] ?? ''}
        onPick={(name) => draft.set('risk', { ...risk, ...settings.profiles[name] })}
      />
      <MarketsEditor
        draft={draft}
        strategies={settings.strategies}
        symbols={practice ? PRACTICE_SYMBOLS : (probe?.symbols ?? [])}
      />
    </Fold>
  );
}

function Rules({ setup }: { setup: Setup }): ReactElement {
  const { draft, planning } = setup;
  return (
    <Fold Icon={BookOpenText} title={t('Mission and rules')}>
      <div className="grid gap-1.5">
        <Label htmlFor="plan-mission">{t('What it should take care of')}</Label>
        <Textarea
          id="plan-mission"
          rows={3}
          maxLength={2000}
          value={String(draft.get('agent.mission') ?? '')}
          onChange={(event) => draft.set('agent.mission', event.target.value)}
        />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="plan-rules">{t('Rules in Markdown')}</Label>
        <Textarea
          id="plan-rules"
          rows={9}
          maxLength={8000}
          value={planning.rules}
          onChange={(event) => planning.setRules(event.target.value)}
          className="font-mono text-sm leading-relaxed"
        />
      </div>
    </Fold>
  );
}

export function Proposal({ setup, plan }: { setup: Setup; plan: TradingPlan }) {
  const summary = plan.summary || t('The cheapest markets of your account.');
  const why = [plan.profile_reason, plan.strategies_reason].filter(Boolean).join(' ');
  return (
    <>
      <Block
        Icon={ListChecks}
        title={plan.summary ? t('What the AI proposes') : t('Proposal by fixed rules')}
      >
        <p className="text-sm leading-relaxed">{summary}</p>
        {plan.caution && (
          <p className="text-sm leading-relaxed text-warn">{plan.caution}</p>
        )}
      </Block>
      <Block
        Icon={CandlestickChart}
        title={t('Markets and strategies')}
        aside={
          <span className="flex items-center gap-1">
            <Badge variant="secondary">
              {t('Risk: {name}', { name: profileLabel(plan.profile).name })}
            </Badge>
            {why && <HelpTip about={t('Markets and strategies')} text={why} />}
          </span>
        }
      >
        <ul className="grid gap-3 [grid-template-columns:repeat(auto-fit,minmax(min(100%,15rem),1fr))]">
          {plan.markets.map((market) => (
            <Market key={market.symbol} market={market} />
          ))}
        </ul>
        <p className="flex flex-wrap items-center gap-1.5">
          {plan.strategies.map((name) => (
            <Badge key={name} variant="outline">
              {strategyLabel(name).name}
            </Badge>
          ))}
        </p>
      </Block>
      <Rules setup={setup} />
      <ByHand setup={setup} />
    </>
  ) satisfies ReactElement;
}
