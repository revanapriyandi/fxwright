import {
  Bell,
  Copy,
  Crosshair,
  Expand,
  FastForward,
  ShoppingCart,
  Trash2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { toast } from 'sonner';

import type { Menu } from '@/components/menu/types';
import { t } from '@/lib/i18n';

import { addDrawing, removeDrawing } from './drawings/store';
import type { PriceView } from './PriceView';
import type { ChartSetup } from './types';

export interface ChartActions {
  onAlert?: (price: number) => void;
  onOrder?: (price: number) => void;
  onPickStop?: (price: number) => void;
}

interface Place {
  view: PriceView;
  /** Relative to the chart. */
  x: number;
  y: number;
  write: (price: number) => string;
  setup: ChartSetup;
  onChange: (change: Partial<ChartSetup>) => void;
  actions: ChartActions;
}

function priceEntries({ view, y, write, setup, actions }: Place): Menu {
  const price = view.priceAt(y);
  if (price === null) return [];
  const text = write(price);
  const { onAlert, onOrder, onPickStop } = actions;
  const optional = (
    run: ((price: number) => void) | undefined,
    label: string,
    Icon: typeof Bell,
  ) => (run ? [{ text: label, Icon, run: () => run(price) }] : []);
  return [
    ...optional(onOrder, t('New order at {price}', { price: text }), ShoppingCart),
    ...optional(onAlert, t('Alert at {price}', { price: text }), Bell),
    ...optional(
      onPickStop,
      t('Calculate lots with a stop at {price}', { price: text }),
      Crosshair,
    ),
    {
      text: t('Horizontal line at {price}', { price: text }),
      run: () => {
        const points = [{ time: 0, price }];
        addDrawing(setup.symbol, { shape: 'horizontal', points });
      },
    },
    {
      text: t('Copy the price {price}', { price: text }),
      Icon: Copy,
      run: () => {
        void navigator.clipboard.writeText(text).then(() => toast.success(t('Copied')));
      },
    },
    'line',
  ];
}

/** What a right click on a chart offers. */
export function chartMenu(place: Place): Menu {
  const { view, x, y, setup, onChange } = place;
  const drawing = view.drawings.find(x, y);
  const remove: Menu = drawing
    ? [
        {
          text: t('Remove this drawing'),
          Icon: Trash2,
          run: () => removeDrawing(setup.symbol, drawing.id),
        },
      ]
    : [];
  return [
    ...remove,
    ...priceEntries(place),
    { text: t('Zoom in'), Icon: ZoomIn, run: () => view.zoom(0.6) },
    { text: t('Zoom out'), Icon: ZoomOut, run: () => view.zoom(1.6) },
    { text: t('Newest bars'), Icon: FastForward, run: () => view.showNewest() },
    { text: t('All bars'), Icon: Expand, run: () => view.showAll() },
    'line',
    {
      text: t('Show trades and AI'),
      checked: setup.showsBot,
      run: () => onChange({ showsBot: !setup.showsBot }),
    },
  ];
}
