import { Globe } from 'lucide-react';
import type { ReactElement } from 'react';

import { useContextSeries } from '@/api/queries';
import type { Context } from '@/api/types';
import { Loaded } from '@/components/Loaded';
import { Nothing } from '@/components/Nothing';
import { formatNumber } from '@/lib/format';
import { t } from '@/lib/i18n';

import { YearChart, type YearPoint } from './YearChart';

const FAR_ABOVE = 1.6; // a limit further away would only flatten the curve

const toPoints = (rows: [string, number][] = []): YearPoint[] =>
  rows.map(([day, value]) => ({ time: Date.parse(`${day}T12:00:00Z`) / 1000, value }));

/** Ten-year rate minus two-year rate, for the days that have both. */
function rateCurve({ us2y = [], us10y = [] }: Context['series']): YearPoint[] {
  const short = new Map(us2y);
  const rows = us10y.flatMap(([day, long]): [string, number][] => {
    const other = short.get(day);
    return other === undefined ? [] : [[day, long - other]];
  });
  return toPoints(rows);
}

function mood(now: number, turmoil: Context['turmoil']): string {
  if (!turmoil.enabled) return '';
  if (now >= turmoil.stop_above_vix) return t('Panic: the AI opens nothing.');
  if (now >= turmoil.reduce_above_vix) return t('Tense: the AI trades at half size.');
  return t('Calm: no restriction from here.');
}

function vixLevels(points: YearPoint[], turmoil: Context['turmoil']) {
  const highest = Math.max(...points.map(({ value }) => value));
  const { enabled, reduce_above_vix: reduce, stop_above_vix: stop } = turmoil;
  const rows = [
    { value: reduce, text: t('Half size above {n}', { n: reduce }) },
    { value: stop, text: t('No trades above {n}', { n: stop }) },
  ];
  return enabled ? rows.filter(({ value }) => value < highest * FAR_ABOVE) : [];
}

function Year({ context }: { context: Context }): ReactElement {
  const { enabled, series, turmoil } = context;
  if (!enabled) {
    return (
      <Nothing Icon={Globe} title={t('World data is switched off')}>
        {t('You can turn it on in the settings under News and world.')}
      </Nothing>
    );
  }
  const vix = toPoints(series.vix);
  if (!vix.length) {
    return (
      <Nothing Icon={Globe} title={t('Not loaded yet')}>
        {t('The AI fetches these numbers when it starts.')}
      </Nothing>
    );
  }
  return (
    <div className="grid h-full gap-4 p-3 lg:grid-cols-3">
      <YearChart
        title={t('Fear index VIX')}
        help={mood(vix[vix.length - 1].value, turmoil)}
        points={vix}
        levels={vixLevels(vix, turmoil)}
        format={(value) => formatNumber(value, 1)}
      />
      <YearChart
        title={t('Policy uncertainty')}
        help={t('Counts news about uncertain economic policy in the US.')}
        points={toPoints(series.uncertainty)}
        format={(value) => formatNumber(value, 0)}
      />
      <YearChart
        title={t('US interest rates, 10 minus 2 years')}
        help={t('Below zero often comes before a weaker economy.')}
        points={rateCurve(series)}
        format={formatNumber}
      />
    </div>
  );
}

export function WorldPanel(): ReactElement {
  const context = useContextSeries();
  return <Loaded query={context}>{(data) => <Year context={data} />}</Loaded>;
}
