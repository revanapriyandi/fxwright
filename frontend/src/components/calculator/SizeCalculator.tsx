import { createElement, type ReactElement, useState } from 'react';

import type { Spec } from '@/api/types';
import { FieldLayout } from '@/components/forms/FieldLayout';
import { MoneyInput } from '@/components/forms/MoneyInput';
import { NumberInput } from '@/components/forms/NumberInput';
import { t } from '@/lib/i18n';
import { pipSize } from '@/lib/pip';

import { SizeAnswer } from './SizeAnswer';

export interface Numbers {
  equity: number;
  risk: number;
  stop: number;
  reward: number;
}

interface Props {
  spec: Spec;
  /** The usual move of one bar. */
  atr: number;
  risk: Record<string, number>;
  equity: number;
  currency: string;
  /** Distance to the stop in pips. Without one, a usual distance is proposed. */
  stop?: number | null;
}

const round = (value: number, digits: number): number => Number(value.toFixed(digits));

/** Twice the usual move of one bar, a common distance for a stop. */
const usualStop = ({ atr, spec }: Pick<Props, 'atr' | 'spec'>): number =>
  round((2 * atr) / pipSize(spec.tick_size), 1);

/** Lots for a trade, and what it can win or lose. */
export function SizeCalculator(props: Props): ReactElement {
  const { spec, risk, equity, currency, stop } = props;
  const [numbers, setNumbers] = useState<Numbers>({
    equity: round(equity, 2),
    risk: risk.risk_per_trade_pct,
    stop: stop ?? usualStop(props),
    reward: 1.5,
  });
  const fields: [key: keyof Numbers, label: string, unit: string][] = [
    ['equity', t('Equity'), currency],
    ['risk', t('Risk per trade'), '%'],
    ['stop', t('Distance to the stop'), 'pip'],
    ['reward', t('Target, compared with the stop'), '×'],
  ];
  return (
    <div className="grid gap-3">
      <div className="grid grid-cols-2 items-end gap-3">
        {fields.map(([key, label, unit]) => (
          <FieldLayout key={key} label={label} unit={unit}>
            {(control) =>
              createElement(key === 'equity' ? MoneyInput : NumberInput, {
                min: 0,
                value: numbers[key],
                onNumber: (value: number) => setNumbers({ ...numbers, [key]: value }),
                ...control,
              })
            }
          </FieldLayout>
        ))}
      </div>
      <SizeAnswer
        numbers={numbers}
        spec={spec}
        cap={risk.max_risk_per_trade_pct}
        currency={currency}
      />
    </div>
  );
}
