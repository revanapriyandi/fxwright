import { type MouseEvent, type ReactElement, useRef, useState } from 'react';

import type { Menu } from '@/components/menu/types';
import { Note } from '@/components/Note';
import { Placeholder } from '@/components/Placeholder';
import { downloadUrl } from '@/lib/csv';
import { formatFixed, formatMoment, formatNumber } from '@/lib/format';
import { t } from '@/lib/i18n';

import { ChartFrame, type TextColumn } from '../ChartFrame';
import { ChartBar } from './ChartBar';
import { clearDrawings, addDrawing, drawings } from './drawings/store';
import { Toolbox } from './drawings/Toolbox';
import type { Shape } from './drawings/types';
import { type ChartActions, chartMenu } from './menu';
import { digitsOf } from './options';
import type { ChartData, ChartSetup } from './types';
import { useChartData } from './useChartData';
import { usePriceView } from './usePriceView';

interface Props {
  setup: ChartSetup;
  onChange: (change: Partial<ChartSetup>) => void;
  /** What a right click offers besides the usual. */
  actions?: ChartActions;
}

const NO_ACTIONS: ChartActions = {};

function columnsFor({ candles }: ChartData): TextColumn<number>[] {
  const digits = digitsOf(candles.spec);
  const price = (title: string, list: number[]): TextColumn<number> => ({
    title,
    numeric: true,
    cell: (i) => formatFixed(list[i], digits),
  });
  return [
    { title: t('Time'), cell: (i) => formatMoment(candles.time[i]) },
    price(t('Opening'), candles.open),
    price(t('High'), candles.high),
    price(t('Low'), candles.low),
    price(t('Closing'), candles.close),
    {
      title: t('Volume'),
      numeric: true,
      cell: (i) => formatNumber(candles.volume[i], 0),
    },
  ];
}

function Drawn(props: Required<Props> & { data: ChartData; onNeedMore: () => void }) {
  const { setup, onChange, actions, data, onNeedMore } = props;
  const holder = useRef<HTMLDivElement>(null);
  const { view, hovered } = usePriceView({ holder, setup, data, onNeedMore });
  const [tool, setTool] = useState<Shape | null>(null);
  const hasDrawings = Boolean(drawings.use()[setup.symbol]?.length);
  const digits = digitsOf(data.candles.spec);

  const pick = (shape: Shape | null): void => {
    setTool(shape);
    view.current?.drawings.use(
      shape && {
        shape,
        done: (points) => {
          setTool(null);
          const text = shape === 'text' ? (window.prompt(t('Text')) ?? '') : undefined;
          if (text !== '') addDrawing(setup.symbol, { shape, points, text });
        },
      },
    );
  };
  const menu = (event: MouseEvent): Menu => {
    const box = holder.current?.getBoundingClientRect();
    if (!view.current || !box) return [];
    return chartMenu({
      view: view.current,
      x: event.clientX - box.left,
      y: event.clientY - box.top,
      write: (price) => formatFixed(price, digits),
      setup,
      onChange,
      actions,
    });
  };
  const savePicture = (): void => {
    const background = getComputedStyle(document.documentElement).getPropertyValue(
      '--card',
    );
    const picture = view.current?.picture(background);
    if (picture) downloadUrl(`${setup.symbol}-${setup.timeframe}.png`, picture);
  };

  return (
    <ChartFrame
      label={t('Price chart of {name}', { name: setup.symbol })}
      columns={columnsFor(data)}
      rows={data.candles.time.map((_, i) => i)}
      menu={menu}
      header={
        <ChartBar
          setup={setup}
          onChange={onChange}
          candles={data.candles}
          hovered={hovered}
          onPicture={savePicture}
        />
      }
    >
      <div className="flex min-h-0 flex-1">
        <Toolbox
          active={tool}
          hasDrawings={hasDrawings}
          onPick={pick}
          onClear={() => clearDrawings(setup.symbol)}
        />
        <div
          ref={holder}
          className={tool ? 'min-w-0 flex-1 cursor-crosshair' : 'min-w-0 flex-1'}
        />
      </div>
    </ChartFrame>
  ) satisfies ReactElement;
}

/** Live prices of one market with indicators, drawings, trades and the opinion of the AI. */
export function PriceChart({
  setup,
  onChange,
  actions = NO_ACTIONS,
}: Props): ReactElement {
  const { data, error, more } = useChartData(setup);
  if (data) return <Drawn {...{ setup, onChange, actions, data }} onNeedMore={more} />;
  return (
    <div className="grid content-start">
      <ChartBar
        setup={setup}
        onChange={onChange}
        candles={undefined}
        hovered={null}
        onPicture={() => undefined}
      />
      <div className="p-3">
        {error ? <Note tone="bad">{error.message}</Note> : <Placeholder chart="h-80" />}
      </div>
    </div>
  );
}
