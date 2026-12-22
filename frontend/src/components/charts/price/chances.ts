// The chance to win as the AI sees it, in a pane of its own.
import {
  type IChartApi,
  type ISeriesApi,
  LineSeries,
  LineStyle,
  type SeriesType,
} from 'lightweight-charts';

import type { Outlook } from '@/api/types';
import { formatPercent } from '@/lib/format';
import { t } from '@/lib/i18n';

import type { Palette } from './colors';
import { at } from './studies';

export class Chances {
  private readonly buy: ISeriesApi<SeriesType>;
  private readonly sell: ISeriesApi<SeriesType>;

  constructor(chart: IChartApi, colors: Palette, threshold: number) {
    const pane = chart.panes().length;
    const add = (title: string, color: string): ISeriesApi<SeriesType> =>
      chart.addSeries(
        LineSeries,
        {
          title,
          color,
          lineWidth: 2,
          priceLineVisible: false,
          crosshairMarkerVisible: false,
          priceFormat: { type: 'custom', formatter: formatPercent },
        },
        pane,
      );
    this.buy = add(t('Buy'), colors.buy);
    this.sell = add(t('Sell'), colors.sell);
    this.buy.createPriceLine({
      price: threshold * 100,
      color: colors.level,
      title: t('Needed'),
      lineWidth: 1,
      lineStyle: LineStyle.Dashed,
    });
  }

  fill({ time, buy = [], sell = [] }: Outlook): void {
    const points = (list: (number | null)[]) =>
      list.flatMap((value, i) =>
        value === null ? [] : [{ time: at(time[i]), value: value * 100 }],
      );
    this.buy.setData(points(buy));
    this.sell.setData(points(sell));
  }
}
