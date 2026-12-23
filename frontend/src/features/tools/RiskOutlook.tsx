import { type ReactElement, useDeferredValue, useMemo, useState } from 'react';

import { useSettings } from '@/api/queries';
import { TimeChart } from '@/components/charts/TimeChart';
import { Scroll } from '@/components/desk/Scroll';
import { FieldLayout } from '@/components/forms/FieldLayout';
import { NumberInput } from '@/components/forms/NumberInput';
import { Loaded } from '@/components/Loaded';
import { Note } from '@/components/Note';
import { Stat } from '@/components/Stat';
import { formatChange, formatNumber, formatPercent } from '@/lib/format';
import { t } from '@/lib/i18n';
import { breakEven, simulate } from '@/lib/risk';

const MOST_TRADES = 1000;

interface Numbers {
  chance: number;
  reward: number;
  risk: number;
  trades: number;
  limit: number;
}

const FIELDS: [key: keyof Numbers, label: string, unit: string][] = [
  ['chance', t('Won'), '%'],
  ['reward', t('Target, compared with the stop'), '×'],
  ['risk', t('Risk per trade'), '%'],
  ['trades', t('Trades'), ''],
  ['limit', t('Stop after a fall of'), '%'],
];

const isSound = ({ chance, reward, risk, trades, limit }: Numbers): boolean =>
  chance >= 0 &&
  chance <= 100 &&
  reward > 0 &&
  risk > 0 &&
  risk < 100 &&
  trades >= 1 &&
  trades <= MOST_TRADES &&
  limit > 0 &&
  limit < 100;

function Answer({ numbers }: { numbers: Numbers }): ReactElement {
  const { chance, reward, risk, trades, limit } = numbers;
  const found = useMemo(
    () =>
      simulate({
        chance: chance / 100,
        reward,
        risk: risk / 100,
        trades: Math.round(trades),
        limit: limit / 100,
      }),
    [chance, reward, risk, trades, limit],
  );
  const end = found.courses[found.courses.length - 1];
  const change = (value: number): string => formatChange((value - 1) * 100);
  const needed = breakEven(reward) * 100;
  return (
    <>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <Stat name={t('Reaches the limit')} value={formatPercent(found.hits * 100, 0)} />
        <Stat
          name={t('Usual result')}
          value={change(end.usual)}
          note={t('{bad} to {good}', { bad: change(end.bad), good: change(end.good) })}
        />
        <Stat name={t('Losses in a row')} value={formatNumber(found.losses, 0)} />
        <Stat name={t('Breaks even at')} value={formatPercent(needed, 0)} />
      </div>
      {chance <= needed && (
        <Note tone="warn">
          {t('With these numbers it loses in the long run, whatever the size.')}
        </Note>
      )}
      <TimeChart
        label={t('1,000 possible courses: a bad, a usual and a good one')}
        className="h-52"
        rows={found.courses.map(({ trade, bad, usual, good }) => ({
          time: trade,
          bad: (bad - 1) * 100,
          usual: (usual - 1) * 100,
          good: (good - 1) * 100,
        }))}
        zero
        format={(value) => formatChange(value)}
        formatTime={(trade) => String(Math.round(trade))}
        formatTitle={(trade) => t('After {n} trades', { n: Math.round(trade) })}
        series={[
          { key: 'good', name: t('Good, 1 in 10 is better'), color: 'var(--series-3)' },
          { key: 'usual', name: t('Usual'), color: 'var(--series-1)' },
          { key: 'bad', name: t('Bad, 1 in 10 is worse'), color: 'var(--series-2)' },
        ]}
      />
    </>
  );
}

function Form({ risk }: { risk: Record<string, number> }): ReactElement {
  const [numbers, setNumbers] = useState<Numbers>({
    chance: 45,
    reward: 1.5,
    risk: risk.risk_per_trade_pct,
    trades: 100,
    limit: risk.max_drawdown_pct,
  });
  const shown = useDeferredValue(numbers);
  return (
    <div className="grid gap-5 text-sm">
      <div className="grid grid-cols-2 items-end gap-3 md:grid-cols-5">
        {FIELDS.map(([key, label, unit]) => (
          <FieldLayout key={key} label={label} unit={unit}>
            {(control) => (
              <NumberInput
                min={0}
                value={numbers[key]}
                onNumber={(value) => setNumbers({ ...numbers, [key]: value })}
                {...control}
              />
            )}
          </FieldLayout>
        ))}
      </div>
      {isSound(shown) ? (
        <Answer numbers={shown} />
      ) : (
        <p className="text-muted-foreground">
          {t('Fill in every number to see the result.')}
        </p>
      )}
    </div>
  );
}

/** How much luck alone can cost, before the money is on the table. */
export function RiskOutlook(): ReactElement {
  const settings = useSettings();
  return (
    <Scroll>
      <Loaded query={settings}>
        {({ values }) => <Form risk={values.risk as Record<string, number>} />}
      </Loaded>
    </Scroll>
  );
}
