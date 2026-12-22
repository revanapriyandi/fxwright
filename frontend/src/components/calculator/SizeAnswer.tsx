import { keepPreviousData, useQuery } from '@tanstack/react-query';
import type { ReactElement } from 'react';

import { post } from '@/api/client';
import type { Size, Spec } from '@/api/types';
import { Definitions } from '@/components/Definitions';
import { formatMoney, formatNumber, formatPercent } from '@/lib/format';
import { t, tx } from '@/lib/i18n';
import { pipSize } from '@/lib/pip';

import type { Numbers } from './SizeCalculator';

interface Props {
  numbers: Numbers;
  spec: Spec;
  /** Most risk the settings allow when the minimum lot forces it. */
  cap: number;
  currency: string;
}

function useSize({ numbers, spec, cap }: Props) {
  const body = {
    spec,
    equity: numbers.equity,
    risk_pct: numbers.risk,
    max_risk_pct: cap,
    stop_distance: numbers.stop * pipSize(spec.tick_size),
  };
  return useQuery({
    queryKey: ['size', body],
    queryFn: () => post<Size>('size', body),
    enabled: Object.values(numbers).every((value) => value > 0),
    placeholderData: keepPreviousData,
  });
}

function Outcome({ size, props }: { size: Size; props: Props }): ReactElement {
  const { numbers, spec, currency } = props;
  const perPip =
    (pipSize(spec.tick_size) / spec.tick_size) * spec.tick_value * size.volume;
  const target = perPip * numbers.stop * numbers.reward;
  return (
    <>
      <p className="text-2xl font-semibold tracking-tight">
        {t('{lot} lot', { lot: formatNumber(size.volume) })}
      </p>
      <Definitions
        items={[
          [
            t('If the stop is hit'),
            <span key="loss" className="text-down">
              −{formatMoney(size.risk_money, currency)}
            </span>,
          ],
          [
            t('If the target is hit'),
            <span key="gain" className="text-up">
              +{formatMoney(target, currency)}
            </span>,
          ],
          [
            t('Part of your equity at risk'),
            formatPercent((size.risk_money / numbers.equity) * 100, 2),
          ],
          [t('Each pip is worth'), formatMoney(perPip, currency)],
          [t('Must win more often than'), formatPercent(100 / (1 + numbers.reward), 0)],
        ]}
      />
    </>
  );
}

export function SizeAnswer(props: Props): ReactElement {
  const { data, error, isEnabled } = useSize(props);
  return (
    <div aria-live="polite" className="grid gap-2 rounded-lg bg-muted/50 p-3 text-xs">
      {!isEnabled && <p>{t('Fill in every number to see the result.')}</p>}
      {isEnabled && error && <p>{error.message}</p>}
      {isEnabled && data && data.volume > 0 && <Outcome size={data} props={props} />}
      {isEnabled && data?.volume === 0 && (
        <>
          <p className="text-xl font-semibold">{t('No trade')}</p>
          <p className="text-muted-foreground">{tx(data.reason)}</p>
        </>
      )}
    </div>
  );
}
